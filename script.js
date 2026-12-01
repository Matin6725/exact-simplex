"use strict";

/* =========================================================
   1. محاسبات کسری کاملاً دقیق با BigInt و ساده‌سازی ب.م.م
   ========================================================= */

function absBigInt(x) {
  return x < 0n ? -x : x;
}

function gcdBigInt(a, b) {
  a = absBigInt(a);
  b = absBigInt(b);
  while (b !== 0n) {
    const t = a % b;
    a = b;
    b = t;
  }
  return a === 0n ? 1n : a;
}

class Fraction {
  constructor(num, den = 1n) {
    let n = typeof num === "bigint" ? num : BigInt(num);
    let d = typeof den === "bigint" ? den : BigInt(den);

    if (d === 0n) {
      throw new Error("مخرج کسر نمی‌تواند صفر باشد.");
    }
    if (d < 0n) {
      n = -n;
      d = -d;
    }
    if (n === 0n) {
      this.num = 0n;
      this.den = 1n;
    } else {
      const g = gcdBigInt(n, d);
      this.num = n / g;
      this.den = d / g;
    }
  }

  static parse(raw) {
    if (raw === null || raw === undefined) return Fraction.ZERO;
    const faDigits = "۰۱۲۳۴۵۶۷۸۹";
    const arDigits = "٠١٢٣٤٥٦٧٨٩";
    let str = String(raw).trim();
    for (let i = 0; i < 10; i++) {
      str = str.replaceAll(faDigits[i], String(i));
      str = str.replaceAll(arDigits[i], String(i));
    }
    str = str
      .replaceAll("−", "-")
      .replaceAll("–", "-")
      .replaceAll("٫", ".")
      .replace(/\s+/g, "");

    if (str === "") return Fraction.ZERO;

    // حالت کسری: a/b
    if (str.includes("/")) {
      const parts = str.split("/");
      if (parts.length !== 2 || parts[0] === "" || parts[1] === "") {
        throw new Error(`فرمت عدد نامعتبر است: "${raw}"`);
      }
      if (!/^[+-]?\d+$/.test(parts[0]) || !/^[+-]?\d+$/.test(parts[1])) {
        throw new Error(`فرمت کسر نامعتبر است: "${raw}"`);
      }
      return new Fraction(BigInt(parts[0]), BigInt(parts[1]));
    }

    // حالت اعشاری در ورودی -> تبدیل فوری به کسر دقیق بدون استفاده از float
    if (str.includes(".")) {
      if (!/^[+-]?\d*\.\d+$/.test(str)) {
        throw new Error(`فرمت عدد نامعتبر است: "${raw}"`);
      }
      const neg = str.startsWith("-");
      const unsigned = str.replace(/^[+-]/, "");
      const [intPart, decPart] = unsigned.split(".");
      const scale = 10n ** BigInt(decPart.length);
      const numerator = BigInt((intPart || "0") + decPart);
      return new Fraction(neg ? -numerator : numerator, scale);
    }

    // حالت عدد صحیح
    if (!/^[+-]?\d+$/.test(str)) {
      throw new Error(`مقدار عددی نامعتبر است: "${raw}"`);
    }
    return new Fraction(BigInt(str), 1n);
  }

  add(other) {
    return new Fraction(
      this.num * other.den + other.num * this.den,
      this.den * other.den
    );
  }

  sub(other) {
    return new Fraction(
      this.num * other.den - other.num * this.den,
      this.den * other.den
    );
  }

  mul(other) {
    return new Fraction(this.num * other.num, this.den * other.den);
  }

  div(other) {
    if (other.isZero()) {
      throw new Error("تقسیم بر صفر رخ داد.");
    }
    return new Fraction(this.num * other.den, this.den * other.num);
  }

  neg() {
    return new Fraction(-this.num, this.den);
  }

  cmp(other) {
    const diff = this.num * other.den - other.num * this.den;
    return diff < 0n ? -1 : diff > 0n ? 1 : 0;
  }

  equals(other) {
    return this.num === other.num && this.den === other.den;
  }

  isZero() {
    return this.num === 0n;
  }

  isPos() {
    return this.num > 0n;
  }

  isNeg() {
    return this.num < 0n;
  }

  toString() {
    return this.den === 1n ? `${this.num}` : `${this.num}/${this.den}`;
  }

  toParenString() {
    return this.den === 1n ? `${this.num}` : `(${this.num}/${this.den})`;
  }
}

Fraction.ZERO = new Fraction(0n, 1n);
Fraction.ONE = new Fraction(1n, 1n);
Fraction.NEG_ONE = new Fraction(-1n, 1n);

/* =========================================================
   2. کلاس عدد خطی بر حسب M بزرگ: m*M + c (با ضرایب کسری دقیق)
   ========================================================= */

class MNum {
  constructor(m = Fraction.ZERO, c = Fraction.ZERO) {
    this.m = m;
    this.c = c;
  }

  static fromFrac(f) {
    return new MNum(Fraction.ZERO, f);
  }

  add(other) {
    return new MNum(this.m.add(other.m), this.c.add(other.c));
  }

  sub(other) {
    return new MNum(this.m.sub(other.m), this.c.sub(other.c));
  }

  mulFrac(f) {
    return new MNum(this.m.mul(f), this.c.mul(f));
  }

  neg() {
    return new MNum(this.m.neg(), this.c.neg());
  }

  cmp(other) {
    const cm = this.m.cmp(other.m);
    return cm !== 0 ? cm : this.c.cmp(other.c);
  }

  equals(other) {
    return this.m.equals(other.m) && this.c.equals(other.c);
  }

  isZero() {
    return this.m.isZero() && this.c.isZero();
  }

  isNeg() {
    return this.cmp(MNum.ZERO) < 0;
  }

  isPos() {
    return this.cmp(MNum.ZERO) > 0;
  }

  toString() {
    if (this.m.isZero()) {
      return this.c.toString();
    }
    let mPart;
    if (this.m.num === 1n && this.m.den === 1n) {
      mPart = "M";
    } else if (this.m.num === -1n && this.m.den === 1n) {
      mPart = "-M";
    } else if (this.m.den === 1n) {
      mPart = `${this.m.num}M`;
    } else {
      mPart = `(${this.m.toString()})M`;
    }

    if (this.c.isZero()) return mPart;
    if (this.c.isPos()) return `${mPart}+${this.c.toString()}`;
    return `${mPart}${this.c.toString()}`;
  }
}

MNum.ZERO = new MNum(Fraction.ZERO, Fraction.ZERO);

/* =========================================================
   3. موتور حل سیمپلکس و روش M بزرگ (پشتیبانی کامل Max و Min)
   ========================================================= */

function formatLinearExpr(terms) {
  let out = "";
  for (const { coeff, name } of terms) {
    if (coeff.isZero()) continue;
    const isNeg = coeff.isNeg();
    const absCoeff = isNeg ? coeff.neg() : coeff;
    const sign = out === "" ? (isNeg ? "-" : "") : isNeg ? " - " : " + ";
    const coeffStr =
      absCoeff.num === 1n && absCoeff.den === 1n
        ? ""
        : absCoeff.den === 1n
        ? `${absCoeff.num}`
        : `(${absCoeff.toString()})`;
    out += `${sign}${coeffStr}${name}`;
  }
  return out === "" ? "0" : out;
}

function solveLP(objType, cObj, rawConstraints) {
  const isMin = objType === "min";
  const objLabel = isMin ? "کمینه‌سازی (Min)" : "بیشینه‌سازی (Max)";
  const numDecisionVars = cObj.length;
  const preprocessingNotes = [];

  // گام ۱: یکسان‌سازی سمت راست منفی (ضرب در -1 و برعکس کردن نامساوی)
  const constraints = rawConstraints.map((con, idx) => {
    let coeffs = con.coeffs.map((x) => x);
    let op = con.op;
    let rhs = con.rhs;

    if (rhs.isNeg()) {
      const oldOp = op;
      coeffs = coeffs.map((x) => x.neg());
      rhs = rhs.neg();
      op = op === "<=" ? ">=" : op === ">=" ? "<=" : "=";
      preprocessingNotes.push(
        `محدودیت ${idx + 1} سمت راست منفی داشت؛ بنابراین در 1- ضرب شد و علامت (${oldOp}) به (${op}) تغییر یافت.`
      );
    }
    return { coeffs, op, rhs };
  });

  // تشخیص خودکار روش حل
  const useBigM = constraints.some((c) => c.op !== "<=");
  const methodName = `${useBigM ? "روش M بزرگ (Big-M)" : "روش سیمپلکس استاندارد"} — ${objLabel}`;
  const methodReason = useBigM
    ? `چون حداقل یک محدودیت از نوع (≥) یا (=) وجود دارد، از روش M بزرگ برای ${objLabel} استفاده شد.`
    : `چون تمام محدودیت‌ها از نوع (≤) با سمت راست نامنفی هستند، از روش سیمپلکس استاندارد برای ${objLabel} استفاده شد.`;

  // ساخت ستون‌ها دقیقاً با ترتیب: X1..Xn ، سپس S_i ، سپس R_i
  const colNames = [];
  const colTypes = []; // 'X', 'S', 'R'
  for (let j = 0; j < numDecisionVars; j++) {
    colNames.push(`X${j + 1}`);
    colTypes.push("X");
  }

  const sIndexMap = new Map();
  const rIndexMap = new Map();

  constraints.forEach((con, i) => {
    if (con.op === "<=" || con.op === ">=") {
      sIndexMap.set(i, colNames.length);
      colNames.push(`S${i + 1}`);
      colTypes.push("S");
    }
  });

  constraints.forEach((con, i) => {
    if (con.op === ">=" || con.op === "=") {
      rIndexMap.set(i, colNames.length);
      colNames.push(`R${i + 1}`);
      colTypes.push("R");
    }
  });

  const numVars = colNames.length;
  const rows = [];
  const basis = [];
  const standardConstraintTexts = [];

  constraints.forEach((con, i) => {
    const row = Array.from({ length: numVars + 1 }, () => Fraction.ZERO);
    const terms = [];

    for (let j = 0; j < numDecisionVars; j++) {
      row[j] = con.coeffs[j];
      terms.push({ coeff: con.coeffs[j], name: `X${j + 1}` });
    }

    if (con.op === "<=") {
      const sCol = sIndexMap.get(i);
      row[sCol] = Fraction.ONE;
      basis.push(sCol);
      terms.push({ coeff: Fraction.ONE, name: `S${i + 1}` });
    } else if (con.op === ">=") {
      const sCol = sIndexMap.get(i);
      const rCol = rIndexMap.get(i);
      row[sCol] = Fraction.NEG_ONE;
      row[rCol] = Fraction.ONE;
      basis.push(rCol);
      terms.push({ coeff: Fraction.NEG_ONE, name: `S${i + 1}` });
      terms.push({ coeff: Fraction.ONE, name: `R${i + 1}` });
    } else {
      const rCol = rIndexMap.get(i);
      row[rCol] = Fraction.ONE;
      basis.push(rCol);
      terms.push({ coeff: Fraction.ONE, name: `R${i + 1}` });
    }

    row[numVars] = con.rhs;
    rows.push(row);
    standardConstraintTexts.push(`${formatLinearExpr(terms)} = ${con.rhs.toString()}`);
  });

  // ساخت سطر z اولیه:
  // حالت Max: Z - c1*X1 - ... + M*R1 + M*R2 = 0
  // حالت Min: Z - c1*X1 - ... - M*R1 - M*R2 = 0
  let zRow = Array.from({ length: numVars + 1 }, () => MNum.ZERO);
  const objTerms = [];
  for (let j = 0; j < numDecisionVars; j++) {
    zRow[j] = MNum.fromFrac(cObj[j].neg());
    objTerms.push({ coeff: cObj[j].neg(), name: `X${j + 1}` });
  }
  const rColsList = [];
  const artZCoeff = isMin ? Fraction.NEG_ONE : Fraction.ONE;
  for (const [, rCol] of rIndexMap.entries()) {
    zRow[rCol] = new MNum(artZCoeff, Fraction.ZERO);
    rColsList.push(colNames[rCol]);
  }

  let stdObjText = "Z";
  for (const { coeff, name } of objTerms) {
    if (coeff.isZero()) continue;
    const isNeg = coeff.isNeg();
    const absC = isNeg ? coeff.neg() : coeff;
    const sign = isNeg ? " - " : " + ";
    const cStr =
      absC.num === 1n && absC.den === 1n
        ? ""
        : absC.den === 1n
        ? `${absC.num}`
        : `(${absC.toString()})`;
    stdObjText += `${sign}${cStr}${name}`;
  }
  const mSignStr = isMin ? " - " : " + ";
  for (const rName of rColsList) {
    stdObjText += `${mSignStr}M${rName}`;
  }
  stdObjText += " = 0";

  // ثبت جداول اولیه و حذف مرحله‌به‌مرحله M
  const initialSteps = [];
  initialSteps.push({
    title: useBigM
      ? `جدول اولیه (قبل از حذف ${isMin ? "-M" : "M"} از ستون متغیرهای مصنوعی)`
      : "جدول اولیه سیمپلکس",
    description: useBigM
      ? `ضرایب تابع هدف در سطر z قرار داده شده و ستون‌های متغیرهای مصنوعی دارای ضریب ${isMin ? "-M" : "+M"} هستند.`
      : `جدول پایه اولیه آماده شروع تکرارهای سیمپلکس (${objLabel}) است.`,
    z: [...zRow],
    rows: rows.map((r) => [...r]),
    basis: [...basis],
  });

  if (useBigM) {
    for (let i = 0; i < basis.length; i++) {
      const bCol = basis[i];
      if (colTypes[bCol] === "R") {
        const bName = colNames[bCol];
        // حالت Max: z_new = z_old - M * row_i
        // حالت Min: z_new = z_old + M * row_i
        const nextZ = zRow.map((val, j) => {
          const delta = new MNum(rows[i][j], Fraction.ZERO);
          return isMin ? val.add(delta) : val.sub(delta);
        });
        zRow = nextZ;
        initialSteps.push({
          title: `صفر کردن ضریب ${isMin ? "-M" : "M"} در ستون ${bName}`,
          description: `عملیات سطری: z_جدید = z_قدیم ${isMin ? "+" : "-"} M × (${bName})`,
          z: [...zRow],
          rows: rows.map((r) => [...r]),
          basis: [...basis],
        });
      }
    }
  }

  // توابع کمکی برای پیوت و تشخیص وضعیت
  function hasPositiveArtificial(curBasis, curRows) {
    for (let i = 0; i < curBasis.length; i++) {
      if (colTypes[curBasis[i]] === "R" && curRows[i][numVars].isPos()) {
        return true;
      }
    }
    return false;
  }

  function hasZeroArtificialInBasis(curBasis, curRows) {
    return curBasis
      .map((bCol, i) => ({ bCol, rhs: curRows[i][numVars] }))
      .filter((item) => colTypes[item.bCol] === "R" && item.rhs.isZero())
      .map((item) => colNames[item.bCol]);
  }

  function hasDegeneracy(curRows) {
    return curRows.some((r) => r[numVars].isZero());
  }

  function extractSolution(curZ, curRows, curBasis) {
    const values = Array.from({ length: numVars }, () => Fraction.ZERO);
    for (let i = 0; i < curBasis.length; i++) {
      values[curBasis[i]] = curRows[i][numVars];
    }
    return {
      zVal: curZ[numVars],
      values,
      decisionValues: values.slice(0, numDecisionVars),
    };
  }

  function stateSignature(curBasis, curRows) {
    const bKey = curBasis.join(",");
    const rKey = curRows
      .map((row) => row.map((f) => `${f.num}/${f.den}`).join(","))
      .join("|");
    return `${bKey}#${rKey}`;
  }

  function doPivot(curZ, curRows, curBasis, enterCol, leaveRow) {
    const pivot = curRows[leaveRow][enterCol];
    const leaveName = colNames[curBasis[leaveRow]];
    const enterName = colNames[enterCol];
    const ops = [];

    const newRows = curRows.map((r) => [...r]);
    newRows[leaveRow] = curRows[leaveRow].map((val) => val.div(pivot));
    ops.push(
      `سطر جدید ${enterName} = (1 / ${pivot.toParenString()}) × سطر ${leaveName}`
    );

    for (let i = 0; i < curRows.length; i++) {
      if (i === leaveRow) continue;
      const factor = curRows[i][enterCol];
      if (!factor.isZero()) {
        newRows[i] = curRows[i].map((val, j) =>
          val.sub(factor.mul(newRows[leaveRow][j]))
        );
        ops.push(
          `سطر جدید ${colNames[curBasis[i]]} = سطر قدیم ${colNames[curBasis[i]]} - (${factor.toString()}) × سطر جدید ${enterName}`
        );
      }
    }

    const zFactor = curZ[enterCol];
    let newZ = [...curZ];
    if (!zFactor.isZero()) {
      newZ = curZ.map((val, j) => val.sub(zFactor.mulFrac(newRows[leaveRow][j])));
      ops.push(
        `سطر جدید z = سطر قدیم z - (${zFactor.toString()}) × سطر جدید ${enterName}`
      );
    }

    const newBasis = [...curBasis];
    newBasis[leaveRow] = enterCol;

    return { newZ, newRows, newBasis, pivot, ops };
  }

  // جستجوی تمام مسیرها (DFS) برای پوشش تساوی متغیر ورودی و خروجی
  const MAX_BRANCHES = 20;
  const MAX_ITERATIONS = 30;
  const branches = [];
  let branchLimitHit = false;
  let anyTieOccurred = false;

  const optCondText = isMin
    ? "تمام ضرایب سطر z نامثبت (≤ 0) هستند"
    : "تمام ضرایب سطر z نامنفی (≥ 0) هستند";
  const strictNonBasicText = isMin ? "اکیداً منفی" : "اکیداً مثبت";

  function dfs(curZ, curRows, curBasis, steps, visited, branchPathLabels) {
    if (branches.length >= MAX_BRANCHES) {
      branchLimitHit = true;
      return;
    }

    if (steps.length >= MAX_ITERATIONS) {
      branches.push({
        labels: branchPathLabels,
        steps,
        status: "CYCLE",
        statusTitle: "توقف به دلیل رسیدن به حداکثر تکرار",
        statusDetail:
          "تعداد تکرارها به حد مجاز رسید (احتمال وجود چرخه یا مسأله بسیار بزرگ).",
        solution: extractSolution(curZ, curRows, curBasis),
        finalZ: curZ,
        finalRows: curRows,
        finalBasis: curBasis,
        degenerate: hasDegeneracy(curRows),
        zeroArtificials: hasZeroArtificialInBasis(curBasis, curRows),
      });
      return;
    }

    // انتخاب متغیر ورودی:
    // حالت Max: منفی‌ترین ضریب در سطر z (< 0)
    // حالت Min: مثبت‌ترین ضریب در سطر z (> 0)
    let bestVal = MNum.ZERO;
    let enterCandidates = [];
    for (let j = 0; j < numVars; j++) {
      const cmpRes = curZ[j].cmp(bestVal);
      const isBetter = isMin ? cmpRes > 0 : cmpRes < 0;
      const hasBest = isMin ? bestVal.isPos() : bestVal.isNeg();

      if (isBetter) {
        bestVal = curZ[j];
        enterCandidates = [j];
      } else if (cmpRes === 0 && hasBest) {
        enterCandidates.push(j);
      }
    }

    // شرط بهینگی برقرار شد
    if (enterCandidates.length === 0) {
      const sol = extractSolution(curZ, curRows, curBasis);
      const zeroArtificials = hasZeroArtificialInBasis(curBasis, curRows);
      const degenerate = hasDegeneracy(curRows);

      // بررسی ناشدنی بودن (باقی ماندن متغیر مصنوعی با مقدار مثبت در پایه)
      if (hasPositiveArtificial(curBasis, curRows)) {
        const posArt = curBasis
          .map((bCol, i) => ({ name: colNames[bCol], val: curRows[i][numVars] }))
          .filter((x) => x.name.startsWith("R") && x.val.isPos())
          .map((x) => `${x.name} = ${x.val.toString()}`);

        branches.push({
          labels: branchPathLabels,
          steps,
          status: "INFEASIBLE",
          statusTitle: "مسأله ناشدنی است (بدون جواب)",
          statusDetail: `با وجود رسیدن به شرط توقف (${optCondText})، متغیر مصنوعی در پایه با مقدار مثبت باقی مانده است (${posArt.join(" ، ")}). بنابراین ناحیه شدنی تهی است.`,
          solution: sol,
          finalZ: curZ,
          finalRows: curRows,
          finalBasis: curBasis,
          degenerate,
          zeroArtificials,
        });
        return;
      }

      // بررسی بی‌نهایت جواب بهینه (متغیر غیرپایه‌ای و غیرمصنوعی با ضریب صفر در سطر z)
      const basisSet = new Set(curBasis);
      const zeroNonBasic = [];
      for (let j = 0; j < numVars; j++) {
        if (!basisSet.has(j) && colTypes[j] !== "R" && curZ[j].isZero()) {
          zeroNonBasic.push(j);
        }
      }

      if (zeroNonBasic.length > 0) {
        const altInfo = analyzeAlternativeSolutions(
          curZ,
          curRows,
          curBasis,
          zeroNonBasic
        );

        if (altInfo.isInfinite) {
          branches.push({
            labels: branchPathLabels,
            steps,
            status: "INFINITE",
            statusTitle: "مسأله دارای بی‌نهایت جواب بهینه است",
            statusDetail: altInfo.detail,
            solution: sol,
            altInfo,
            finalZ: curZ,
            finalRows: curRows,
            finalBasis: curBasis,
            degenerate,
            zeroArtificials,
          });
          return;
        } else {
          branches.push({
            labels: branchPathLabels,
            steps,
            status: "OPTIMAL",
            statusTitle: "جواب بهینه یکتا (با نقطه تباهیده)",
            statusDetail: `مقدار بهینه به دست آمد. متغیر غیرپایه‌ای (${zeroNonBasic.map((j) => colNames[j]).join("، ")}) در سطر z ضریب صفر دارد اما به دلیل تباهیدگی (نسبت صفر)، تغییر پایه روی همین نقطه بهینه باقی می‌ماند.`,
            solution: sol,
            finalZ: curZ,
            finalRows: curRows,
            finalBasis: curBasis,
            degenerate: true,
            zeroArtificials,
          });
          return;
        }
      }

      // جواب بهینه یکتا
      branches.push({
        labels: branchPathLabels,
        steps,
        status: "OPTIMAL",
        statusTitle: "جواب بهینه یکتا",
        statusDetail: `${optCondText}، تمام متغیرهای غیرپایه‌ای غیرمصنوعی دارای ضریب ${strictNonBasicText} هستند و هیچ متغیر مصنوعی مثبتی در پایه باقی نمانده است.`,
        solution: sol,
        finalZ: curZ,
        finalRows: curRows,
        finalBasis: curBasis,
        degenerate,
        zeroArtificials,
      });
      return;
    }

    const enterTied = enterCandidates.length > 1;
    if (enterTied) anyTieOccurred = true;

    for (const enterCol of enterCandidates) {
      // محاسبه نسبت‌ها (آزمون کمترین نسبت نامنفی)
      const ratios = [];
      let minRatio = null;
      let leaveCandidates = [];

      for (let i = 0; i < curRows.length; i++) {
        const a = curRows[i][enterCol];
        if (a.isPos()) {
          const r = curRows[i][numVars].div(a);
          ratios.push(r);
          if (minRatio === null || r.cmp(minRatio) < 0) {
            minRatio = r;
            leaveCandidates = [i];
          } else if (r.cmp(minRatio) === 0) {
            leaveCandidates.push(i);
          }
        } else {
          ratios.push(null);
        }
      }

      // نبود عنصر مثبت در ستون ورودی -> بررسی نامحدود یا ناشدنی
      if (leaveCandidates.length === 0) {
        const blockedStep = {
          iter: steps.length + 1,
          enterCol,
          leaveRow: null,
          pivot: null,
          ratios,
          tieNote: enterTied
            ? `تساوی در متغیر ورودی بین (${enterCandidates.map((c) => colNames[c]).join(" و ")}) ← انتخاب: ورود ${colNames[enterCol]}`
            : null,
          beforeZ: [...curZ],
          beforeRows: curRows.map((r) => [...r]),
          beforeBasis: [...curBasis],
          afterZ: null,
          afterRows: null,
          afterBasis: null,
          ops: [],
        };

        // اگر بهترین ستون ورودی ضریب M صفر داشته باشد و متغیر مصنوعی مثبت هنوز در پایه باشد -> ناشدنی
        const isInfeasibleTrap =
          hasPositiveArtificial(curBasis, curRows) && bestVal.m.isZero();

        branches.push({
          labels: enterTied
            ? [...branchPathLabels, `ورود ${colNames[enterCol]}`]
            : branchPathLabels,
          steps: [...steps, blockedStep],
          status: isInfeasibleTrap ? "INFEASIBLE" : "UNBOUNDED",
          statusTitle: isInfeasibleTrap
            ? "مسأله ناشدنی است (بدون جواب)"
            : "مسأله نامحدود است (Unbounded)",
          statusDetail: isInfeasibleTrap
            ? `دیگر هیچ ستونی برای کاهش مجموع متغیرهای مصنوعی وجود ندارد و همچنان متغیر مصنوعی با مقدار مثبت در پایه باقی مانده است؛ بنابراین ناحیه شدنی تهی است.`
            : `متغیر ${colNames[enterCol]} برای ورود انتخاب شد اما تمام درایه‌های ستون آن کوچک‌تر یا مساوی صفر هستند. بنابراین هیچ محدودیتی مانع ${isMin ? "کاهش بی‌نهایت (∞-)" : "افزایش بی‌نهایت (∞+)"} تابع هدف Z نیست.`,
          solution: extractSolution(curZ, curRows, curBasis),
          finalZ: curZ,
          finalRows: curRows,
          finalBasis: curBasis,
          degenerate: hasDegeneracy(curRows),
          zeroArtificials: hasZeroArtificialInBasis(curBasis, curRows),
        });
        continue;
      }

      const leaveTied = leaveCandidates.length > 1;
      if (leaveTied) anyTieOccurred = true;

      for (const leaveRow of leaveCandidates) {
        const tieNotes = [];
        const nextLabels = [...branchPathLabels];

        if (enterTied) {
          tieNotes.push(
            `تساوی در متغیر ورودی بین (${enterCandidates.map((c) => colNames[c]).join(" ، ")}) ← انتخاب این مسیر: ورود ${colNames[enterCol]}`
          );
          nextLabels.push(`گام ${steps.length + 1}: ورود ${colNames[enterCol]}`);
        }
        if (leaveTied) {
          tieNotes.push(
            `تساوی در متغیر خروجی (نسبت ${minRatio.toString()}) بین (${leaveCandidates.map((r) => colNames[curBasis[r]]).join(" ، ")}) ← انتخاب این مسیر: خروج ${colNames[curBasis[leaveRow]]}`
          );
          nextLabels.push(`گام ${steps.length + 1}: خروج ${colNames[curBasis[leaveRow]]}`);
        }

        const { newZ, newRows, newBasis, pivot, ops } = doPivot(
          curZ,
          curRows,
          curBasis,
          enterCol,
          leaveRow
        );

        const stepObj = {
          iter: steps.length + 1,
          enterCol,
          leaveRow,
          pivot,
          ratios,
          minRatio,
          tieNote: tieNotes.length > 0 ? tieNotes.join(" | ") : null,
          beforeZ: [...curZ],
          beforeRows: curRows.map((r) => [...r]),
          beforeBasis: [...curBasis],
          afterZ: newZ,
          afterRows: newRows,
          afterBasis: newBasis,
          ops,
        };

        const sig = stateSignature(newBasis, newRows);
        if (visited.has(sig)) {
          branches.push({
            labels: nextLabels,
            steps: [...steps, stepObj],
            status: "CYCLE",
            statusTitle: "تشخیص چرخه (Cycling) بر اثر تباهیدگی",
            statusDetail:
              "این مسیر به یک جدول تکراری بازگشت (چرخه سیمپلکس). حل در این شاخه متوقف شد تا از حلقه بی‌نهایت جلوگیری شود.",
            solution: extractSolution(newZ, newRows, newBasis),
            finalZ: newZ,
            finalRows: newRows,
            finalBasis: newBasis,
            degenerate: true,
            zeroArtificials: hasZeroArtificialInBasis(newBasis, newRows),
          });
        } else {
          const nextVisited = new Set(visited);
          nextVisited.add(sig);
          dfs(newZ, newRows, newBasis, [...steps, stepObj], nextVisited, nextLabels);
        }
      }
    }
  }

  function analyzeAlternativeSolutions(curZ, curRows, curBasis, zeroCols) {
    const primarySol = extractSolution(curZ, curRows, curBasis);

    for (const altCol of zeroCols) {
      let minRatio = null;
      let leaveRow = -1;
      const ratios = [];

      for (let i = 0; i < curRows.length; i++) {
        const a = curRows[i][altCol];
        if (a.isPos()) {
          const r = curRows[i][numVars].div(a);
          ratios.push(r);
          if (minRatio === null || r.cmp(minRatio) < 0) {
            minRatio = r;
            leaveRow = i;
          }
        } else {
          ratios.push(null);
        }
      }

      // حالت ۱: نیم‌خط بهینه نامحدود (تمام درایه‌های ستون altCol <= 0)
      if (leaveRow === -1) {
        const dir = Array.from({ length: numDecisionVars }, () => Fraction.ZERO);
        if (altCol < numDecisionVars) dir[altCol] = Fraction.ONE;
        for (let i = 0; i < curBasis.length; i++) {
          if (curBasis[i] < numDecisionVars) {
            dir[curBasis[i]] = curRows[i][altCol].neg();
          }
        }
        return {
          isInfinite: true,
          type: "RAY",
          enterCol: altCol,
          direction: dir,
          detail: `متغیر غیرپایه‌ای ${colNames[altCol]} در سطر z ضریب صفر دارد و هیچ درایه مثبتی در ستون آن نیست؛ بنابراین در امتداد این متغیر بی‌نهایت جواب بهینه روی یک نیم‌خط وجود دارد.`,
        };
      }

      // حالت ۲: نقطه گوشه‌ای بهینه دوم (نسبت اکیداً مثبت)
      if (minRatio.isPos()) {
        const { newZ, newRows, newBasis, pivot, ops } = doPivot(
          curZ,
          curRows,
          curBasis,
          altCol,
          leaveRow
        );
        const secondSol = extractSolution(newZ, newRows, newBasis);

        const isDistinct = secondSol.decisionValues.some(
          (v, idx) => !v.equals(primarySol.decisionValues[idx])
        );

        if (isDistinct) {
          return {
            isInfinite: true,
            type: "SEGMENT",
            enterCol: altCol,
            leaveRow,
            pivot,
            ratios,
            ops,
            altZ: newZ,
            altRows: newRows,
            altBasis: newBasis,
            secondSol,
            detail: `متغیر غیرپایه‌ای ${colNames[altCol]} در جدول بهینه دارای ضریب صفر در سطر z است. با وارد کردن ${colNames[altCol]} به پایه، یک نقطه گوشه‌ای بهینه جدید با همین مقدار Z به دست می‌آید و تمام ترکیب‌های محدب این دو نقطه نیز بهینه هستند.`,
          };
        }
      }
    }

    return { isInfinite: false };
  }

  const initVisited = new Set([stateSignature(basis, rows)]);
  dfs(zRow, rows, basis, [], initVisited, []);

  return {
    objType,
    useBigM,
    methodName,
    methodReason,
    preprocessingNotes,
    stdObjText,
    standardConstraintTexts,
    colNames,
    colTypes,
    numDecisionVars,
    initialSteps,
    branches,
    anyTieOccurred,
    branchLimitHit,
  };
}

/* =========================================================
   4. رندر رابط کاربری، فرم ورودی و نمایش جدول‌ها (چپ به راست)
   ========================================================= */

const numVarsInput = document.getElementById("numVars");
const numConsInput = document.getElementById("numCons");
const objTypeSelect = document.getElementById("objType");
const buildBtn = document.getElementById("buildBtn");
const objectiveInputsEl = document.getElementById("objectiveInputs");
const constraintsContainerEl = document.getElementById("constraintsContainer");
const solveBtn = document.getElementById("solveBtn");
const clearBtn = document.getElementById("clearBtn");
const errorBoxEl = document.getElementById("errorBox");
const resultsSectionEl = document.getElementById("resultsSection");

const PRESETS = {
  user_bigm_min: {
    objType: "min",
    vars: 2,
    cons: 3,
    obj: ["4", "1"],
    constraints: [
      { coeffs: ["3", "1"], op: "=", rhs: "3" },
      { coeffs: ["4", "3"], op: ">=", rhs: "6" },
      { coeffs: ["1", "2"], op: "<=", rhs: "3" },
    ],
  },
  user_bigm_max: {
    objType: "max",
    vars: 3,
    cons: 2,
    obj: ["2", "3", "-5"],
    constraints: [
      { coeffs: ["1", "1", "1"], op: "=", rhs: "7" },
      { coeffs: ["2", "-5", "1"], op: ">=", rhs: "10" },
    ],
  },
  simplex_max: {
    objType: "max",
    vars: 2,
    cons: 2,
    obj: ["3", "5"],
    constraints: [
      { coeffs: ["1", "0"], op: "<=", rhs: "4" },
      { coeffs: ["3", "2"], op: "<=", rhs: "18" },
    ],
  },
  simplex_min: {
    objType: "min",
    vars: 2,
    cons: 2,
    obj: ["-2", "-3"],
    constraints: [
      { coeffs: ["1", "1"], op: "<=", rhs: "4" },
      { coeffs: ["1", "0"], op: "<=", rhs: "2" },
    ],
  },
  tie_enter: {
    objType: "max",
    vars: 2,
    cons: 2,
    obj: ["2", "2"],
    constraints: [
      { coeffs: ["1", "2"], op: "<=", rhs: "4" },
      { coeffs: ["2", "1"], op: "<=", rhs: "4" },
    ],
  },
  tie_leave: {
    objType: "max",
    vars: 2,
    cons: 2,
    obj: ["3", "9"],
    constraints: [
      { coeffs: ["1", "4"], op: "<=", rhs: "8" },
      { coeffs: ["1", "2"], op: "<=", rhs: "4" },
    ],
  },
  infinite: {
    objType: "max",
    vars: 2,
    cons: 2,
    obj: ["2", "4"],
    constraints: [
      { coeffs: ["1", "2"], op: "<=", rhs: "5" },
      { coeffs: ["1", "1"], op: "<=", rhs: "4" },
    ],
  },
  infeasible: {
    objType: "max",
    vars: 2,
    cons: 2,
    obj: ["3", "2"],
    constraints: [
      { coeffs: ["1", "1"], op: "<=", rhs: "2" },
      { coeffs: ["1", "1"], op: ">=", rhs: "5" },
    ],
  },
  unbounded: {
    objType: "max",
    vars: 2,
    cons: 2,
    obj: ["2", "1"],
    constraints: [
      { coeffs: ["1", "-2"], op: "<=", rhs: "2" },
      { coeffs: ["-1", "1"], op: "<=", rhs: "1" },
    ],
  },
};

function buildForm(nVars, nCons, presetData = null) {
  objectiveInputsEl.innerHTML = "";
  constraintsContainerEl.innerHTML = "";

  if (presetData && presetData.objType) {
    objTypeSelect.value = presetData.objType;
  }

  // تابع هدف
  for (let j = 0; j < nVars; j++) {
    const term = document.createElement("div");
    term.className = "term-box";

    if (j > 0) {
      const plus = document.createElement("span");
      plus.className = "plus-sign";
      plus.textContent = "+";
      term.appendChild(plus);
    }

    const input = document.createElement("input");
    input.type = "text";
    input.className = "coeff-input";
    input.id = `obj_${j}`;
    input.placeholder = "0";
    input.value = presetData ? presetData.obj[j] : "0";

    const label = document.createElement("span");
    label.className = "math-label";
    label.textContent = `X${j + 1}`;

    term.appendChild(input);
    term.appendChild(label);
    objectiveInputsEl.appendChild(term);
  }

  // محدودیت‌ها
  for (let i = 0; i < nCons; i++) {
    const row = document.createElement("div");
    row.className = "constraint-row";

    const idxBadge = document.createElement("span");
    idxBadge.className = "constraint-index";
    idxBadge.textContent = `${i + 1})`;
    row.appendChild(idxBadge);

    const eqBox = document.createElement("div");
    eqBox.className = "equation-inputs";

    for (let j = 0; j < nVars; j++) {
      const term = document.createElement("div");
      term.className = "term-box";

      if (j > 0) {
        const plus = document.createElement("span");
        plus.className = "plus-sign";
        plus.textContent = "+";
        term.appendChild(plus);
      }

      const input = document.createElement("input");
      input.type = "text";
      input.className = "coeff-input";
      input.id = `con_${i}_${j}`;
      input.placeholder = "0";
      input.value = presetData ? presetData.constraints[i].coeffs[j] : "0";

      const label = document.createElement("span");
      label.className = "math-label";
      label.textContent = `X${j + 1}`;

      term.appendChild(input);
      term.appendChild(label);
      eqBox.appendChild(term);
    }

    const select = document.createElement("select");
    select.className = "op-select";
    select.id = `op_${i}`;
    [
      { val: "<=", txt: "≤" },
      { val: ">=", txt: "≥" },
      { val: "=", txt: "=" },
    ].forEach((o) => {
      const opt = document.createElement("option");
      opt.value = o.val;
      opt.textContent = o.txt;
      select.appendChild(opt);
    });
    select.value = presetData ? presetData.constraints[i].op : "<=";

    const rhsInput = document.createElement("input");
    rhsInput.type = "text";
    rhsInput.className = "rhs-input";
    rhsInput.id = `rhs_${i}`;
    rhsInput.placeholder = "0";
    rhsInput.value = presetData ? presetData.constraints[i].rhs : "0";

    eqBox.appendChild(select);
    eqBox.appendChild(rhsInput);
    row.appendChild(eqBox);
    constraintsContainerEl.appendChild(row);
  }
}

function showError(msg) {
  errorBoxEl.textContent = msg;
  errorBoxEl.classList.remove("hidden");
  resultsSectionEl.classList.add("hidden");
}

function hideError() {
  errorBoxEl.classList.add("hidden");
  errorBoxEl.textContent = "";
}

function renderTableauHTML(colNames, zRow, rows, basis, options = {}) {
  const { enterCol = null, leaveRow = null, ratios = null } = options;
  const showRatios = Array.isArray(ratios);

  let html = `<div class="table-wrapper" dir="ltr"><table class="simplex-table" dir="ltr"><thead><tr>`;
  html += `<th class="fa-header">متغیر پایه</th>`;
  colNames.forEach((name, j) => {
    const enterCls = j === enterCol ? " col-enter" : "";
    html += `<th class="math-cell${enterCls}">${name}</th>`;
  });
  html += `<th class="fa-header">سمت راست</th>`;
  if (showRatios) {
    html += `<th class="fa-header">نسبت (θ)</th>`;
  }
  html += `</tr></thead><tbody>`;

  // سطر z
  html += `<tr class="z-row"><td class="basic-col math-cell">z</td>`;
  for (let j = 0; j < colNames.length; j++) {
    const enterCls = j === enterCol ? " col-enter" : "";
    html += `<td class="math-cell${enterCls}">${zRow[j].toString()}</td>`;
  }
  html += `<td class="math-cell">${zRow[colNames.length].toString()}</td>`;
  if (showRatios) {
    html += `<td class="math-cell">—</td>`;
  }
  html += `</tr>`;

  // سطرهای محدودیت
  for (let i = 0; i < rows.length; i++) {
    const isLeave = i === leaveRow;
    html += `<tr class="${isLeave ? "row-leave" : ""}">`;
    html += `<td class="basic-col math-cell">${colNames[basis[i]]}</td>`;

    for (let j = 0; j < colNames.length; j++) {
      let cls = "math-cell";
      if (j === enterCol && isLeave) {
        cls += " pivot-cell";
      } else if (j === enterCol) {
        cls += " col-enter";
      }
      html += `<td class="${cls}">${rows[i][j].toString()}</td>`;
    }

    html += `<td class="math-cell">${rows[i][colNames.length].toString()}</td>`;

    if (showRatios) {
      const rVal = ratios[i] === null ? "—" : ratios[i].toString();
      html += `<td class="math-cell">${rVal}</td>`;
    }
    html += `</tr>`;
  }

  html += `</tbody></table></div>`;
  return html;
}

function renderResults(res) {
  let html = "";

  // کارت خلاصه روش و فرم استاندارد
  html += `<div class="card">`;
  html += `<div class="branch-header">
    <h2>تنظیم مسأله و فرم استاندارد</h2>
    <span class="badge badge-info">${res.methodName}</span>
  </div>`;
  html += `<p>${res.methodReason}</p>`;

  if (res.preprocessingNotes.length > 0) {
    html += `<div class="note-box">${res.preprocessingNotes.join("<br>")}</div>`;
  }

  html += `<div class="std-equations">
    <div><strong>Objective (${res.objType.toUpperCase()}):</strong> ${res.stdObjText}</div>
    ${res.standardConstraintTexts
      .map((eq, i) => `<div><strong>(${i + 1})</strong> ${eq}</div>`)
      .join("")}
  </div>`;

  // جداول اولیه (و حذف مرحله‌به‌مرحله M)
  html += `<div style="margin-top: 20px;">`;
  res.initialSteps.forEach((st) => {
    html += `<div class="step-block">
      <div class="step-title">${st.title}</div>
      <div class="step-meta">${st.description}</div>
      ${renderTableauHTML(res.colNames, st.z, st.rows, st.basis)}
    </div>`;
  });
  html += `</div></div>`;

  // اطلاع‌رسانی در صورت چندمسیره بودن
  if (res.anyTieOccurred && res.branches.length > 1) {
    html += `<div class="card" style="background:#eef2ff; border-color:#a5b4fc;">
      <strong>تساوی در انتخاب متغیر ورودی یا خروجی تشخیص داده شد:</strong>
      مسأله در مجموع با <strong>${res.branches.length} مسیر</strong> جداگانه حل شده است که جزئیات تمام مسیرها در ادامه نمایش داده می‌شود.
      ${res.branchLimitHit ? "<br><small>(به دلیل تعداد زیاد انشعاب‌ها، حداکثر ۲۰ مسیر نمایش داده شده است.)</small>" : ""}
    </div>`;
  }

  // رندر هر مسیر
  res.branches.forEach((br, idx) => {
    const statusClassMap = {
      OPTIMAL: { card: "status-optimal", badge: "badge-success" },
      INFINITE: { card: "status-infinite", badge: "badge-purple" },
      INFEASIBLE: { card: "status-infeasible", badge: "badge-danger" },
      UNBOUNDED: { card: "status-unbounded", badge: "badge-warning" },
      CYCLE: { card: "status-cycle", badge: "badge-warning" },
    };
    const stCls = statusClassMap[br.status] || statusClassMap.OPTIMAL;
    const branchTitle =
      res.branches.length > 1
        ? `مسیر ${idx + 1}${br.labels.length ? ` (${br.labels.join(" ← ")})` : ""}`
        : "مراحل حل و جداول پیوت";

    html += `<div class="card branch-card">
      <div class="branch-header">
        <h2>${branchTitle}</h2>
        <span class="badge ${stCls.badge}">${br.statusTitle}</span>
      </div>`;

    if (br.steps.length === 0) {
      html += `<p class="step-meta">جدول اولیه بدون نیاز به پیوت به شرط توقف رسید.</p>`;
    } else {
      br.steps.forEach((st) => {
        html += `<div class="step-block">`;
        if (st.tieNote) {
          html += `<div class="tie-alert">${st.tieNote}</div>`;
        }

        if (st.leaveRow === null) {
          html += `<div class="step-title">تکرار ${st.iter}: انتخاب متغیر ورودی ${res.colNames[st.enterCol]} (بدون متغیر خروجی مجاز)</div>`;
          html += renderTableauHTML(
            res.colNames,
            st.beforeZ,
            st.beforeRows,
            st.beforeBasis,
            { enterCol: st.enterCol, ratios: st.ratios }
          );
        } else {
          const enterName = res.colNames[st.enterCol];
          const leaveName = res.colNames[st.beforeBasis[st.leaveRow]];
          html += `<div class="step-title">تکرار ${st.iter}: ورود <span class="math-inline">${enterName}</span> و خروج <span class="math-inline">${leaveName}</span> (عنصر لولا: <span class="math-inline">${st.pivot.toString()}</span>)</div>`;
          html += `<div class="step-meta">انتخاب عنصر لولا و محاسبه نسبت‌ها در جدول قبل از پیوت:</div>`;
          html += renderTableauHTML(
            res.colNames,
            st.beforeZ,
            st.beforeRows,
            st.beforeBasis,
            { enterCol: st.enterCol, leaveRow: st.leaveRow, ratios: st.ratios }
          );

          html += `<div class="row-ops" style="margin-top:12px;">
            <strong>عملیات سطری انجام‌شده:</strong>
            <ul>${st.ops.map((o) => `<li><span class="math-inline">${o}</span></li>`).join("")}</ul>
          </div>`;

          html += `<div class="step-meta">جدول حاصل پس از پیوت (تکرار ${st.iter}):</div>`;
          html += renderTableauHTML(
            res.colNames,
            st.afterZ,
            st.afterRows,
            st.afterBasis
          );
        }
        html += `</div>`;
      });
    }

    // باکس نتیجه نهایی مسیر
    html += `<div class="status-panel ${stCls.card}">
      <h3>${br.statusTitle}</h3>
      <p style="margin:6px 0 0;">${br.statusDetail}</p>`;

    if (br.status === "OPTIMAL" || br.status === "INFINITE") {
      html += `<div class="solution-grid">
        <span class="sol-pill z-pill">Z* = ${br.solution.zVal.toString()}</span>
        ${br.solution.decisionValues
          .map((v, j) => `<span class="sol-pill">X${j + 1} = ${v.toString()}</span>`)
          .join("")}
      </div>`;

      const extraPills = [];
      for (let j = res.numDecisionVars; j < res.colNames.length; j++) {
        extraPills.push(`${res.colNames[j]} = ${br.solution.values[j].toString()}`);
      }
      if (extraPills.length > 0) {
        html += `<p style="margin:10px 0 0; font-size:0.86rem;">
          متغیرهای کمکی / مصنوعی: <span class="math-inline">${extraPills.join(" , ")}</span>
        </p>`;
      }
    }

    // نمایش جواب دوم و ترکیب محدب در حالت بی‌نهایت جواب
    if (br.status === "INFINITE" && br.altInfo) {
      if (br.altInfo.type === "SEGMENT") {
        const p1 = `(${br.solution.decisionValues.map((v) => v.toString()).join(", ")})`;
        const p2 = `(${br.altInfo.secondSol.decisionValues.map((v) => v.toString()).join(", ")})`;
        html += `<div class="alt-section">
          <strong>نقطه گوشه‌ای بهینه دوم (با ورود ${res.colNames[br.altInfo.enterCol]}):</strong>
          <div class="solution-grid">
            <span class="sol-pill z-pill">Z* = ${br.altInfo.secondSol.zVal.toString()}</span>
            ${br.altInfo.secondSol.decisionValues
              .map((v, j) => `<span class="sol-pill">X${j + 1} = ${v.toString()}</span>`)
              .join("")}
          </div>
          <p style="margin:10px 0;">
            فرم کلی بی‌نهایت جواب بهینه:
            <span class="math-inline">X(λ) = λ${p1} + (1 - λ)${p2} ,  0 ≤ λ ≤ 1</span>
          </p>
          <div style="margin-top:10px;">
            ${renderTableauHTML(
              res.colNames,
              br.altInfo.altZ,
              br.altInfo.altRows,
              br.altInfo.altBasis
            )}
          </div>
        </div>`;
      } else if (br.altInfo.type === "RAY") {
        const p1 = `(${br.solution.decisionValues.map((v) => v.toString()).join(", ")})`;
        const dirStr = `(${br.altInfo.direction.map((v) => v.toString()).join(", ")})`;
        html += `<div class="alt-section">
          <strong>فرم کلی بی‌نهایت جواب بهینه (نیم‌خط بهینه):</strong>
          <p style="margin:6px 0 0;">
            <span class="math-inline">X(t) = ${p1} + t · ${dirStr} ,  t ≥ 0</span>
          </p>
        </div>`;
      }
    }

    if (br.degenerate && (br.status === "OPTIMAL" || br.status === "INFINITE")) {
      html += `<div class="note-box">
        <strong>توجه (تباهیدگی / Degeneracy):</strong> حداقل یکی از متغیرهای پایه در جدول نهایی مقدار صفر دارد.
      </div>`;
    }

    if (
      br.zeroArtificials.length > 0 &&
      (br.status === "OPTIMAL" || br.status === "INFINITE")
    ) {
      html += `<div class="note-box">
        <strong>نکته:</strong> متغیر مصنوعی (${br.zeroArtificials.join("، ")}) با مقدار <strong>صفر</strong> در پایه نهایی باقی مانده است؛ مسأله همچنان شدنی و بهینه است (نشان‌دهنده محدودیت زائد یا تباهیدگی).
      </div>`;
    }

    html += `</div></div>`;
  });

  resultsSectionEl.innerHTML = html;
  resultsSectionEl.classList.remove("hidden");
  resultsSectionEl.scrollIntoView({ behavior: "smooth", block: "start" });
}

/* =========================================================
   5. رویدادها (Event Listeners)
   ========================================================= */

buildBtn.addEventListener("click", () => {
  hideError();
  const nVars = Math.min(10, Math.max(1, parseInt(numVarsInput.value, 10) || 2));
  const nCons = Math.min(10, Math.max(1, parseInt(numConsInput.value, 10) || 2));
  numVarsInput.value = nVars;
  numConsInput.value = nCons;
  buildForm(nVars, nCons);
  resultsSectionEl.classList.add("hidden");
});

document.querySelectorAll("[data-preset]").forEach((btn) => {
  btn.addEventListener("click", () => {
    hideError();
    const preset = PRESETS[btn.dataset.preset];
    if (!preset) return;
    numVarsInput.value = preset.vars;
    numConsInput.value = preset.cons;
    buildForm(preset.vars, preset.cons, preset);
    resultsSectionEl.classList.add("hidden");
  });
});

clearBtn.addEventListener("click", () => {
  hideError();
  document
    .querySelectorAll(".coeff-input, .rhs-input")
    .forEach((inp) => (inp.value = "0"));
  resultsSectionEl.classList.add("hidden");
});

solveBtn.addEventListener("click", () => {
  hideError();
  try {
    const objType = objTypeSelect.value;
    const nVars = parseInt(numVarsInput.value, 10);
    const nCons = parseInt(numConsInput.value, 10);

    const cObj = [];
    for (let j = 0; j < nVars; j++) {
      cObj.push(Fraction.parse(document.getElementById(`obj_${j}`).value));
    }

    const rawConstraints = [];
    for (let i = 0; i < nCons; i++) {
      const coeffs = [];
      for (let j = 0; j < nVars; j++) {
        coeffs.push(Fraction.parse(document.getElementById(`con_${i}_${j}`).value));
      }
      const op = document.getElementById(`op_${i}`).value;
      const rhs = Fraction.parse(document.getElementById(`rhs_${i}`).value);
      rawConstraints.push({ coeffs, op, rhs });
    }

    const result = solveLP(objType, cObj, rawConstraints);
    renderResults(result);
  } catch (err) {
    showError(err.message || "خطایی در پردازش ورودی‌ها رخ داد.");
  }
});

// بارگذاری اولیه با مثال فایل جدید شما (Min / Big-M)
window.addEventListener("DOMContentLoaded", () => {
  const p = PRESETS.user_bigm_min;
  numVarsInput.value = p.vars;
  numConsInput.value = p.cons;
  buildForm(p.vars, p.cons, p);
});