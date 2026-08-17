// src/lib/api.ts
import { MockDB, Store, Participant, Loan, Repayment, MonthlyPerformance, InvestmentExpenditure } from "./mock-db";

const generateId = (prefix: string) => `${prefix}-${Math.random().toString(36).substr(2, 9)}`;

// --- ダッシュボード用API ---
export const getDashboardData = async (targetYearMonth?: string) => {
  const stores = await MockDB.getStores();
  const participants = await MockDB.getParticipants();
  const loans = await MockDB.getLoans();
  const performances = await MockDB.getMonthlyPerformances();

  if (!targetYearMonth) {
    const today = new Date();
    today.setMonth(today.getMonth() - 1);
    targetYearMonth = `${today.getFullYear()}-${String(today.getMonth() + 1).padStart(2, '0')}`;
  }

  const totalLoans = loans.reduce((sum, loan) => sum + loan.amount, 0);
  const totalRepaid = loans.reduce((sum, loan) => sum + loan.repaidAmount, 0);
  const totalBalance = loans.reduce((sum, loan) => sum + loan.balance, 0);
  const totalFundingRequired = stores.reduce((sum, store) => sum + (store.totalFundingRequired || 0), 0);

  let repayingStoreCount = 0;
  let completedStoreCount = 0;
  let totalFsFeeAmountThisMonth = 0;
  let totalFsFeeAmount = 0;
  let totalRepaymentCapacityThisMonth = 0;
  let totalActualRepaymentAmountThisMonth = 0;

  const storeSummaries = stores.map(store => {
    const storeLoans = loans.filter(l => l.storeId === store.id);
    const participantCount = new Set(storeLoans.map(l => l.participantId)).size;
    const storeTotalLoans = storeLoans.reduce((sum, l) => sum + l.amount, 0);
    const storeTotalRepaid = storeLoans.reduce((sum, l) => sum + l.repaidAmount, 0);
    const storeTotalBalance = storeLoans.reduce((sum, l) => sum + l.balance, 0);

    let overallRepaymentStatus = "not_started";
    if (storeTotalBalance === 0 && storeTotalLoans > 0) {
      overallRepaymentStatus = "completed";
      completedStoreCount++;
    } else if (storeTotalRepaid > 0 || storeTotalLoans > 0) {
      overallRepaymentStatus = "repaying";
      repayingStoreCount++;
    }

    const storePerformances = performances.filter(p => p.storeId === store.id).sort((a, b) => b.yearMonth.localeCompare(a.yearMonth));
    const targetPerformance = storePerformances.find(p => p.yearMonth === targetYearMonth);
    
    const storeTotalFsFee = storePerformances.reduce((sum, p) => sum + (p.fsFeeAmount || 0), 0);
    totalFsFeeAmount += storeTotalFsFee;

    let isMissingPerformance = false;
    let isNoCapacity = false;
    let isUnpredictable = false;

    let targetFsFeeAmount = 0;
    let targetRepaymentCapacity = 0;
    let targetRemainingCapacity = 0;
    let targetActualRepayment = 0;
    let targetRepaymentStatus = "not_calculated";

    if (!targetPerformance) {
      isMissingPerformance = true;
    } else {
      targetFsFeeAmount = targetPerformance.fsFeeAmount || 0;
      targetRepaymentCapacity = targetPerformance.repaymentCapacity || 0;
      targetRemainingCapacity = targetPerformance.remainingRepaymentCapacity || 0;
      targetActualRepayment = targetPerformance.actualRepaymentAmount || 0;
      targetRepaymentStatus = targetPerformance.repaymentStatus || "未返済";

      if (targetRepaymentCapacity <= 0) {
        isNoCapacity = true;
      }
    }

    totalFsFeeAmountThisMonth += targetFsFeeAmount;
    totalRepaymentCapacityThisMonth += targetRemainingCapacity;
    totalActualRepaymentAmountThisMonth += targetActualRepayment;

    const recent3 = storePerformances.slice(0, 3);
    const avgCapacity = recent3.length > 0 
      ? recent3.reduce((sum, p) => sum + p.repaymentCapacity, 0) / recent3.length 
      : 0;

    let monthsToComplete = -1;
    if (storeTotalBalance > 0) {
      if (avgCapacity > 0) {
        monthsToComplete = storeTotalBalance / avgCapacity;
      } else {
        isUnpredictable = true;
      }
    }

    return {
      store,
      participantCount,
      fsLoanFunding: storeTotalLoans,
      totalRepaid: storeTotalRepaid,
      totalBalance: storeTotalBalance,
      overallRepaymentStatus,
      targetPerformance: targetPerformance ? {
        fsFeeAmount: targetFsFeeAmount,
        repaymentCapacity: targetRepaymentCapacity,
        remainingRepaymentCapacity: targetRemainingCapacity,
        actualRepaymentAmount: targetActualRepayment,
        repaymentStatus: targetRepaymentStatus,
        cashDeficit: targetPerformance.cashDeficit || 0,
      } : null,
      monthsToComplete,
      isMissingPerformance,
      isNoCapacity,
      isUnpredictable
    };
  });

  return {
    targetYearMonth,
    summary: {
      participantCount: participants.length,
      storeCount: stores.length,
      repayingStoreCount,
      completedStoreCount,
      totalFundingRequired,
      totalLoans,
      totalRepaid,
      totalBalance,
      totalFsFeeAmountThisMonth,
      totalFsFeeAmount,
      totalRepaymentCapacityThisMonth,
      totalActualRepaymentAmountThisMonth
    },
    storeSummaries
  };
};

// --- 店舗管理用API ---
export const getStoreDetails = async (storeId: string) => {
  const stores = await MockDB.getStores();
  const store = stores.find(s => s.id === storeId);
  if (!store) throw new Error("Store not found");

  const allLoans = await MockDB.getLoans();
  const storeLoans = allLoans.filter(l => l.storeId === storeId);
  
  const fsLoanFunding = storeLoans.reduce((sum, l) => sum + l.amount, 0);
  const totalRepaid = storeLoans.reduce((sum, l) => sum + l.repaidAmount, 0);
  const totalBalance = storeLoans.reduce((sum, l) => sum + l.balance, 0);
  
  const allParticipants = await MockDB.getParticipants();
  const storeParticipants = storeLoans.map(loan => {
    const p = allParticipants.find(p => p.id === loan.participantId);
    return { ...p, loan };
  });

  const performances = await MockDB.getMonthlyPerformances();
  const storePerformances = performances.filter(p => p.storeId === storeId).sort((a, b) => a.yearMonth.localeCompare(b.yearMonth));

  const latestPerformance = storePerformances.length > 0 ? storePerformances[storePerformances.length - 1] : null;

  // 累計FS業務報酬
  const totalFsFeeAmount = storePerformances.reduce((sum, p) => sum + (p.fsFeeAmount || 0), 0);
  
  const repayableAmountThisMonth = latestPerformance ? latestPerformance.remainingRepaymentCapacity : 0;

  // 全体返済ステータス判定
  let overallRepaymentStatus = "not_started";
  if (totalBalance === 0 && fsLoanFunding > 0) {
    overallRepaymentStatus = "completed";
  } else if (totalRepaid > 0) {
    overallRepaymentStatus = "repaying";
  } else if (storeLoans.length > 0) {
    overallRepaymentStatus = "repaying";
  }
  
  // 当月返済ステータス判定
  let monthlyRepaymentStatus = "not_calculated";
  if (latestPerformance) {
    if (latestPerformance.repaymentCapacity <= 0) {
      if (latestPerformance.cashDeficit && latestPerformance.cashDeficit > 0) {
        monthlyRepaymentStatus = "cash_deficit";
      } else {
        monthlyRepaymentStatus = "no_capacity";
      }
    } else if (latestPerformance.remainingRepaymentCapacity === 0) {
      monthlyRepaymentStatus = "repaid";
    } else if (latestPerformance.actualRepaymentAmount > 0) {
      monthlyRepaymentStatus = "partially_repaid";
    } else {
      monthlyRepaymentStatus = "available";
    }
  }

  const distribution = storeParticipants.map(sp => {
    const ratio = totalBalance > 0 ? sp.loan.balance / totalBalance : 0;
    const allocated = repayableAmountThisMonth * ratio;
    return {
      loanId: sp.loan.id,
      participantId: sp.id,
      name: sp.name,
      balance: sp.loan.balance,
      ratio,
      allocatedAmount: allocated
    };
  });

  return {
    store,
    fsLoanFunding,
    totalRepaid,
    totalBalance,
    participants: storeParticipants,
    performances: storePerformances,
    repaymentInfo: {
      latestPerformance,
      overallRepaymentStatus,
      monthlyRepaymentStatus,
      totalFsFeeAmount,
      remainingRepaymentCapacity: latestPerformance?.remainingRepaymentCapacity || 0,
      repayableAmountThisMonth,
      distribution
    }
  };
};

// --- 参加者管理用API ---
export const getParticipants = async () => {
  const participants = await MockDB.getParticipants();
  const loans = await MockDB.getLoans();

  return participants.map(p => {
    const participantLoans = loans.filter(l => l.participantId === p.id);
    const storeCount = new Set(participantLoans.map(l => l.storeId)).size;
    const totalLoans = participantLoans.reduce((sum, l) => sum + l.amount, 0);
    const totalRepaid = participantLoans.reduce((sum, l) => sum + l.repaidAmount, 0);
    const totalBalance = participantLoans.reduce((sum, l) => sum + l.balance, 0);

    return {
      ...p,
      storeCount,
      totalLoans,
      totalRepaid,
      totalBalance
    };
  });
};

export const getParticipantDetails = async (participantId: string) => {
  const participants = await MockDB.getParticipants();
  const participant = participants.find(p => p.id === participantId);
  if (!participant) throw new Error("Participant not found");

  const loans = await MockDB.getLoans();
  const stores = await MockDB.getStores();
  
  const participantLoans = loans.filter(l => l.participantId === participantId).map(loan => {
    const store = stores.find(s => s.id === loan.storeId);
    return {
      ...loan,
      storeName: store ? store.name : "不明な店舗"
    };
  });

  const totalLoans = participantLoans.reduce((sum, l) => sum + l.amount, 0);
  const totalRepaid = participantLoans.reduce((sum, l) => sum + l.repaidAmount, 0);
  const totalBalance = participantLoans.reduce((sum, l) => sum + l.balance, 0);

  return {
    participant,
    totalLoans,
    totalRepaid,
    totalBalance,
    loans: participantLoans,
    availableStores: stores // 新規貸付追加フォームの選択肢用
  };
};

export const addStore = async (data: Partial<Store>) => {
  const stores = await MockDB.getStores();
  const newStore: Store = {
    id: generateId("store"),
    name: data.name || "",
    openedAt: data.openedAt || new Date().toISOString().split("T")[0],
    operationStatus: data.operationStatus || "出店準備中",
    repaymentStatus: "返済前",
    totalFundingRequired: data.totalFundingRequired || 0,
    headOfficeFunding: data.headOfficeFunding || 0,
    plannedFsFunding: data.plannedFsFunding || 0,
    targetUnits: data.targetUnits || 0,
    amountPerUnit: data.amountPerUnit || 0,
    bankLoanAmount: data.bankLoanAmount || 0,
    annualInterestRate: data.annualInterestRate || 0,
    bankLoanDate: data.bankLoanDate || "",
    bankRepaymentStartDate: data.bankRepaymentStartDate || "",
    bankRepaymentTermMonths: data.bankRepaymentTermMonths || 0,
    monthlyBankRepayment: data.monthlyBankRepayment || 0,
    bankLoanBalance: data.bankLoanAmount || 0,
    bankLoanNotes: data.bankLoanNotes || "",
    fsFeeRate: data.fsFeeRate || 0.15,
    taxReserveRate: data.taxReserveRate || 0.50,
    reserveFundRate: data.reserveFundRate || 0.10,
    notes: data.notes || "",
    createdAt: new Date().toISOString(),
    updatedAt: new Date().toISOString()
  };
  stores.push(newStore);
  await MockDB.setStores(stores);
  return newStore;
};

export const addParticipant = async (data: Partial<Participant>) => {
  const participants = await MockDB.getParticipants();
  const newParticipant: Participant = {
    id: generateId("p"),
    name: data.name || "",
    department: data.department || "",
    role: data.role || "",
    status: data.status || "返済中",
    notes: data.notes || "",
    createdAt: new Date().toISOString(),
    updatedAt: new Date().toISOString()
  };
  participants.push(newParticipant);
  await MockDB.setParticipants(participants);
  return newParticipant;
};

export const addLoan = async (data: Partial<Loan>) => {
  if (!data.amount || data.amount <= 0) {
    throw new Error("貸付額は1円以上である必要があります");
  }

  const loans = await MockDB.getLoans();
  const newLoan: Loan = {
    id: generateId("loan"),
    storeId: data.storeId || "",
    participantId: data.participantId || "",
    amount: data.amount,
    repaidAmount: 0,
    balance: data.amount,
    loanedAt: data.loanedAt || new Date().toISOString().split("T")[0],
    status: "返済中",
    createdAt: new Date().toISOString(),
    updatedAt: new Date().toISOString()
  };
  loans.push(newLoan);
  await MockDB.setLoans(loans);
  return newLoan;
};

// --- 月次実績登録API ---
export const registerMonthlyPerformance = async (data: Partial<MonthlyPerformance>) => {
  const performances = await MockDB.getMonthlyPerformances();
  const stores = await MockDB.getStores();
  
  const store = stores.find(s => s.id === data.storeId);
  if (!store) throw new Error("Store not found");

  const profit = data.profitBeforeFsFee || 0;
  const calcBase = Math.max(profit, 0); // 赤字の場合は0として計算
  
  const fsFeeRate = store.fsFeeRate;
  const taxReserveRate = store.taxReserveRate;
  const reserveFundRate = store.reserveFundRate;
  
  const taxReserve = calcBase * taxReserveRate;
  const reserveFundAmount = calcBase * reserveFundRate;
  
  const principalRepayment = data.principalRepayment || 0;
  const interestPayment = data.interestPayment || 0;
  const bankRepayment = data.bankRepayment !== undefined ? data.bankRepayment : (principalRepayment + interestPayment);

  // --- 新しいFS業務報酬補填ロジック ---
  // FS報酬予定
  const preliminaryFsFee = calcBase * fsFeeRate;
  
  // 必須控除(税金、銀行返済、予備金)を引いたあとの残額
  const availableBeforeFsFee = profit - taxReserve - bankRepayment - reserveFundAmount;
  
  // 実際に支払うFS報酬 (予定額と残額(0以上)の小さい方)
  const actualFsFee = Math.min(preliminaryFsFee, Math.max(availableBeforeFsFee, 0));
  
  // FS報酬を減らして補填した額
  const fsFeeReduction = preliminaryFsFee - actualFsFee;
  
  // 補填しきれなかった最終的な資金不足
  const cashDeficit = Math.max(-availableBeforeFsFee, 0);
  
  // 最終的にSV返済に回せる額
  const repCap = Math.max(availableBeforeFsFee - actualFsFee, 0);
  const rawRepaymentCapacity = profit - actualFsFee - taxReserve - bankRepayment - reserveFundAmount; // DB保存用
  
  const newPerformance: MonthlyPerformance = {
    id: generateId("mp"),
    storeId: data.storeId || "",
    yearMonth: data.yearMonth || "",
    sales: data.sales || 0,
    profitBeforeFsFee: profit,
    fsFeeRate: fsFeeRate,
    preliminaryFsFee: preliminaryFsFee,
    fsFeeReduction: fsFeeReduction,
    fsFeeAmount: actualFsFee,
    taxReserveRate: taxReserveRate,
    taxReserve: taxReserve,
    bankRepayment: bankRepayment,
    principalRepayment: principalRepayment,
    interestPayment: interestPayment,
    reserveFundRate: reserveFundRate,
    reserveFundAmount: reserveFundAmount,
    repaymentCapacity: repCap,
    rawRepaymentCapacity: rawRepaymentCapacity,
    cashDeficit: cashDeficit,
    actualRepaymentAmount: 0,
    remainingRepaymentCapacity: repCap,
    repaymentStatus: "未返済",
    expenses: data.expenses,
    notes: data.notes || "",
    externalSource: data.externalSource || null,
    externalRecordId: data.externalRecordId || null,
    createdAt: new Date().toISOString(),
    updatedAt: new Date().toISOString()
  };

  performances.push(newPerformance);
  await MockDB.setMonthlyPerformances(performances);
  return newPerformance;
};

// 月次返済の実行
export const executeMonthlyRepayment = async (storeId: string, yearMonth: string) => {
  // 最新データの再取得
  const stores = await MockDB.getStores();
  const performances = await MockDB.getMonthlyPerformances();
  const loans = await MockDB.getLoans();
  const repayments = await MockDB.getRepayments();

  const store = stores.find(s => s.id === storeId);
  if (!store) throw new Error("Store not found");

  const performanceIndex = performances.findIndex(p => p.storeId === storeId && p.yearMonth === yearMonth);
  if (performanceIndex === -1) throw new Error("Monthly performance not found");
  
  const performance = performances[performanceIndex];

  // 二重実行防止と残高・原資の確認
  if (performance.remainingRepaymentCapacity <= 0) {
    throw new Error("No remaining repayment capacity (Already repaid or zero capacity)");
  }
  
  const storeLoans = loans.filter(l => l.storeId === storeId && l.balance > 0);
  const totalBalance = storeLoans.reduce((sum, l) => sum + l.balance, 0);

  if (totalBalance <= 0) {
    throw new Error("No outstanding loans (All loans are fully repaid)");
  }

  // 1. 返済実行額 (SV返済原資とFS貸付残高の小さい方)
  const executionAmount = Math.min(performance.remainingRepaymentCapacity, totalBalance);

  // 2. 端数処理を含む按分計算
  const distributions = storeLoans.map(loan => {
    const ratio = loan.balance / totalBalance;
    const theoreticalAmount = executionAmount * ratio;
    const floorAmount = Math.floor(theoreticalAmount);
    return {
      loan,
      ratio,
      theoreticalAmount,
      floorAmount,
      fraction: theoreticalAmount - floorAmount,
      finalAmount: floorAmount
    };
  });

  const distributedAmount = distributions.reduce((sum, d) => sum + d.floorAmount, 0);
  const difference = executionAmount - distributedAmount;

  if (difference > 0) {
    // 優先順位: 端数が大きい順 -> 残高が大きい順
    distributions.sort((a, b) => {
      if (Math.abs(b.fraction - a.fraction) > 0.0001) {
        return b.fraction - a.fraction;
      }
      return b.loan.balance - a.loan.balance;
    });

    for (let i = 0; i < difference; i++) {
      distributions[i % distributions.length].finalAmount += 1;
    }
  }

  // 元の順序(または表示順)に一応戻す (ID順)
  distributions.sort((a, b) => a.loan.id.localeCompare(b.loan.id));

  // 3. データ更新の準備 (FirestoreのBatch/Transaction想定)
  const newRepayments: Repayment[] = [];
  const today = new Date().toISOString();

  for (const dist of distributions) {
    if (dist.finalAmount <= 0) continue;

    // Repaymentレコード作成
    const repayment: Repayment = {
      id: generateId("rep"),
      loanId: dist.loan.id,
      storeId: storeId,
      participantId: dist.loan.participantId,
      monthlyPerformanceId: performance.id,
      yearMonth: yearMonth,
      amount: dist.finalAmount,
      repaidAt: today,
      notes: "月次返済実行",
      createdAt: today,
      updatedAt: today
    };
    newRepayments.push(repayment);

    // Loanの更新
    const loanIndex = loans.findIndex(l => l.id === dist.loan.id);
    if (loanIndex !== -1) {
      loans[loanIndex].balance -= dist.finalAmount;
      loans[loanIndex].repaidAmount += dist.finalAmount;
      
      if (loans[loanIndex].balance <= 0) {
        loans[loanIndex].balance = 0;
        loans[loanIndex].status = "完済";
      }
    }
  }

  // MonthlyPerformanceの更新
  performance.actualRepaymentAmount += executionAmount;
  performance.remainingRepaymentCapacity -= executionAmount;
  
  // 再投資原資の計算と保存 (返済実行後に余ったSV返済原資)
  performance.investmentReserveContribution = Math.max(performance.repaymentCapacity - performance.actualRepaymentAmount, 0);

  performances[performanceIndex] = performance;

  // 4. データ保存
  await MockDB.setLoans(loans);
  await MockDB.setRepayments([...repayments, ...newRepayments]);
  await MockDB.setMonthlyPerformances(performances);

  return {
    executionAmount,
    distributions: distributions.map(d => ({
      participantId: d.loan.participantId,
      name: d.loan.participantId, // 本来は名前を結合するがIDを返す
      amount: d.finalAmount,
      beforeBalance: d.loan.balance + d.finalAmount,
      afterBalance: d.loan.balance
    }))
  };
};

// --- 返済登録API ---
export const registerRepayment = async (storeId: string, performanceId: string, distributions: {loanId: string, participantId: string, amount: number}[], notes: string) => {
  const loans = await MockDB.getLoans();
  const repayments = await MockDB.getRepayments();
  const performances = await MockDB.getMonthlyPerformances();

  let totalRepaymentAmount = 0;

  for (const dist of distributions) {
    if (dist.amount <= 0) continue;

    const loanIndex = loans.findIndex(l => l.id === dist.loanId);
    if (loanIndex >= 0) {
      if (dist.amount > loans[loanIndex].balance) {
        throw new Error(`返済額(${dist.amount})が貸付残高(${loans[loanIndex].balance})を超えています`);
      }

      const perf = performances.find(p => p.id === performanceId);
      const newRepayment: Repayment = {
        id: generateId("rep"),
        loanId: dist.loanId,
        storeId,
        participantId: dist.participantId,
        monthlyPerformanceId: performanceId,
        yearMonth: perf ? perf.yearMonth : "",
        amount: dist.amount,
        repaidAt: new Date().toISOString(),
        notes,
        createdAt: new Date().toISOString(),
        updatedAt: new Date().toISOString()
      };
      repayments.push(newRepayment);

      loans[loanIndex].repaidAmount += dist.amount;
      loans[loanIndex].balance = loans[loanIndex].amount - loans[loanIndex].repaidAmount;
      if (loans[loanIndex].balance <= 0) {
        loans[loanIndex].status = "返済完了";
      }
      loans[loanIndex].updatedAt = new Date().toISOString();
      totalRepaymentAmount += dist.amount;
    }
  }

  const perfIndex = performances.findIndex(p => p.id === performanceId);
  if (perfIndex >= 0) {
    performances[perfIndex].actualRepaymentAmount += totalRepaymentAmount;
    performances[perfIndex].remainingRepaymentCapacity = Math.max(performances[perfIndex].repaymentCapacity - performances[perfIndex].actualRepaymentAmount, 0);
    
    if (performances[perfIndex].remainingRepaymentCapacity <= 0) {
      performances[perfIndex].repaymentStatus = "返済完了";
    } else if (performances[perfIndex].actualRepaymentAmount > 0) {
      performances[perfIndex].repaymentStatus = "一部返済済";
    }
    performances[perfIndex].updatedAt = new Date().toISOString();
  }

  await MockDB.setLoans(loans);
  await MockDB.setRepayments(repayments);
  await MockDB.setMonthlyPerformances(performances);

  return true;
};

// --- 更新・削除・取消 API (Phase 3) ---

// 店舗の更新
export const updateStore = async (storeId: string, data: Partial<Store>) => {
  const stores = await MockDB.getStores();
  const index = stores.findIndex(s => s.id === storeId);
  if (index === -1) throw new Error("Store not found");
  
  stores[index] = { ...stores[index], ...data, updatedAt: new Date().toISOString() };
  await MockDB.setStores(stores);
  return stores[index];
};

// 店舗の削除
export const deleteStore = async (storeId: string) => {
  const performances = await MockDB.getMonthlyPerformances();
  const loans = await MockDB.getLoans();
  
  if (performances.some(p => p.storeId === storeId) || loans.some(l => l.storeId === storeId)) {
    throw new Error("月次実績または貸付情報が存在する店舗は削除できません");
  }

  const stores = await MockDB.getStores();
  const filtered = stores.filter(s => s.id !== storeId);
  await MockDB.setStores(filtered);
  return true;
};

// 参加者の更新
export const updateParticipant = async (participantId: string, data: Partial<Participant>) => {
  const participants = await MockDB.getParticipants();
  const index = participants.findIndex(p => p.id === participantId);
  if (index === -1) throw new Error("Participant not found");

  participants[index] = { ...participants[index], ...data, updatedAt: new Date().toISOString() };
  await MockDB.setParticipants(participants);
  return participants[index];
};

// 参加者の削除
export const deleteParticipant = async (participantId: string) => {
  const loans = await MockDB.getLoans();
  if (loans.some(l => l.participantId === participantId)) {
    throw new Error("貸付情報が存在する参加者は削除できません");
  }

  const participants = await MockDB.getParticipants();
  const filtered = participants.filter(p => p.id !== participantId);
  await MockDB.setParticipants(filtered);
  return true;
};

// 貸付の更新
export const updateLoan = async (loanId: string, data: Partial<Loan>) => {
  const loans = await MockDB.getLoans();
  const index = loans.findIndex(l => l.id === loanId);
  if (index === -1) throw new Error("Loan not found");

  const loan = loans[index];
  if (loan.repaidAmount > 0 && data.amount !== undefined && data.amount !== loan.amount) {
    throw new Error("返済実績が存在するため、貸付元本は変更できません");
  }

  loans[index] = { ...loan, ...data, updatedAt: new Date().toISOString() };
  // 金額変更時は残高も合わせる (返済実績0の時のみ)
  if (data.amount !== undefined && loan.repaidAmount === 0) {
    loans[index].balance = data.amount;
  }
  
  await MockDB.setLoans(loans);
  return loans[index];
};

// 貸付の削除
export const deleteLoan = async (loanId: string) => {
  const loans = await MockDB.getLoans();
  const loan = loans.find(l => l.id === loanId);
  if (!loan) throw new Error("Loan not found");

  if (loan.repaidAmount > 0) {
    throw new Error("返済実績が存在する貸付は削除できません");
  }

  const filtered = loans.filter(l => l.id !== loanId);
  await MockDB.setLoans(filtered);
  return true;
};

// 月次実績の更新
export const updateMonthlyPerformance = async (performanceId: string, data: Partial<MonthlyPerformance>) => {
  const performances = await MockDB.getMonthlyPerformances();
  const index = performances.findIndex(p => p.id === performanceId);
  if (index === -1) throw new Error("Monthly performance not found");

  const p = performances[index];
  if (p.actualRepaymentAmount > 0) {
    throw new Error("この月は返済実績が確定済みです。修正する場合は返済実績の取消が必要です");
  }
  if (data.sales !== undefined) p.sales = data.sales;
  if (data.expenses !== undefined) p.expenses = data.expenses;

  const profit = data.profitBeforeFsFee !== undefined ? data.profitBeforeFsFee : p.profitBeforeFsFee;  // 再計算
  const calcBase = Math.max(profit, 0);
  const taxReserve = calcBase * p.taxReserveRate;
  const reserveFundAmount = calcBase * p.reserveFundRate;
  
  const principalRepayment = data.principalRepayment !== undefined ? data.principalRepayment : p.principalRepayment;
  const interestPayment = data.interestPayment !== undefined ? data.interestPayment : p.interestPayment;
  // 更新時に元金・利息のいずれかが変更された場合はbankRepaymentを再計算する。
  // それ以外は従来の bankRepayment の値を優先（手動上書き対策）
  const bankRepayment = (data.principalRepayment !== undefined || data.interestPayment !== undefined) 
    ? ((principalRepayment || 0) + (interestPayment || 0))
    : (data.bankRepayment !== undefined ? data.bankRepayment : p.bankRepayment);
  
  // --- 新しいFS業務報酬補填ロジック ---
  const preliminaryFsFee = calcBase * p.fsFeeRate;
  const availableBeforeFsFee = profit - taxReserve - bankRepayment - reserveFundAmount;
  const actualFsFee = Math.min(preliminaryFsFee, Math.max(availableBeforeFsFee, 0));
  const fsFeeReduction = preliminaryFsFee - actualFsFee;
  
  const cashDeficit = Math.max(-availableBeforeFsFee, 0);
  const repCap = Math.max(availableBeforeFsFee - actualFsFee, 0);
  const rawRepaymentCapacity = profit - actualFsFee - taxReserve - bankRepayment - reserveFundAmount;

  performances[index] = {
    ...p,
    ...data,
    profitBeforeFsFee: profit,
    preliminaryFsFee,
    fsFeeReduction,
    fsFeeAmount: actualFsFee,
    taxReserve,
    reserveFundAmount,
    bankRepayment,
    principalRepayment,
    interestPayment,
    repaymentCapacity: repCap,
    rawRepaymentCapacity,
    cashDeficit,
    remainingRepaymentCapacity: repCap,
    updatedAt: new Date().toISOString()
  };

  await MockDB.setMonthlyPerformances(performances);
  return performances[index];
};

// 月次実績の削除
export const deleteMonthlyPerformance = async (performanceId: string) => {
  const performances = await MockDB.getMonthlyPerformances();
  const p = performances.find(p => p.id === performanceId);
  if (!p) throw new Error("Monthly performance not found");

  if (p.actualRepaymentAmount > 0) {
    throw new Error("この月は返済実績が確定済みのため、削除できません");
  }

  const filtered = performances.filter(p => p.id !== performanceId);
  await MockDB.setMonthlyPerformances(filtered);
  return true;
};

// 月次返済の一括取消
export const cancelMonthlyRepayment = async (performanceId: string, operator: string = "system", reason: string = "") => {
  const performances = await MockDB.getMonthlyPerformances();
  const pIndex = performances.findIndex(p => p.id === performanceId);
  if (pIndex === -1) throw new Error("Monthly performance not found");
  const performance = performances[pIndex];

  if (performance.actualRepaymentAmount === 0) {
    throw new Error("この月には取消対象の返済実績が存在しません");
  }

  const repayments = await MockDB.getRepayments();
  const targetRepayments = repayments.filter(r => r.monthlyPerformanceId === performanceId);

  if (targetRepayments.length === 0) {
    throw new Error("対象の返済履歴が見つかりませんでした");
  }

  // --- 再投資残高のマイナスチェック ---
  const summary = await getStoreInvestmentSummary(performance.storeId);
  const contributionToCancel = performance.investmentReserveContribution || 0;
  const newBalance = summary.totalContribution - contributionToCancel - summary.totalExpenditure;
  if (newBalance < 0) {
    throw new Error("この返済を取り消すと、再投資支出済み金額が再投資原資を上回ります。先に再投資支出を取消・修正してください。");
  }

  const loans = await MockDB.getLoans();

  // 取消処理（巻き戻し）
  let totalCanceledAmount = 0;
  for (const rep of targetRepayments) {
    const loanIndex = loans.findIndex(l => l.id === rep.loanId);
    if (loanIndex !== -1) {
      loans[loanIndex].repaidAmount -= rep.amount;
      loans[loanIndex].balance += rep.amount;
      // 完済から返済中へ戻す
      if (loans[loanIndex].status === "完済" || loans[loanIndex].status === "返済完了") {
        loans[loanIndex].status = "返済中";
      }
      loans[loanIndex].updatedAt = new Date().toISOString();
      totalCanceledAmount += rep.amount;
    }
  }

  // MonthlyPerformanceの巻き戻し
  performances[pIndex].actualRepaymentAmount -= totalCanceledAmount;
  performances[pIndex].remainingRepaymentCapacity += totalCanceledAmount;
  
  if (performances[pIndex].remainingRepaymentCapacity === performances[pIndex].repaymentCapacity) {
    performances[pIndex].repaymentStatus = "未返済";
  } else if (performances[pIndex].actualRepaymentAmount > 0) {
    performances[pIndex].repaymentStatus = "一部返済済";
  } else {
    performances[pIndex].repaymentStatus = "未返済";
  }
  
  // 取消時は再投資原資もリセット
  performances[pIndex].investmentReserveContribution = 0;
  
  performances[pIndex].updatedAt = new Date().toISOString();

  // 履歴の削除 (将来的に監査ログ等へ移行するための準備として、今は物理削除)
  const remainingRepayments = repayments.filter(r => r.monthlyPerformanceId !== performanceId);

  await MockDB.setLoans(loans);
  await MockDB.setMonthlyPerformances(performances);
  await MockDB.setRepayments(remainingRepayments);

  // （任意）将来の拡張用: 取消ログを別のコレクション等へ保存
  // console.log(`Canceled Repayment: ${totalCanceledAmount} at ${new Date().toISOString()} by ${operator}. Reason: ${reason}`);

  return true;
};

// --- 再投資管理API (Phase 5) ---

export const getStoreInvestmentSummary = async (storeId: string) => {
  const performances = await MockDB.getMonthlyPerformances();
  const expenditures = await MockDB.getInvestmentExpenditures();

  const storePerformances = performances.filter(p => p.storeId === storeId);
  const storeExpenditures = expenditures.filter(e => e.storeId === storeId);

  const totalContribution = storePerformances.reduce((sum, p) => sum + (p.investmentReserveContribution || 0), 0);
  const totalExpenditure = storeExpenditures.reduce((sum, e) => sum + e.amount, 0);
  const balance = totalContribution - totalExpenditure;

  return {
    totalContribution,
    totalExpenditure,
    balance
  };
};

export const getInvestmentExpenditures = async (storeId: string) => {
  const expenditures = await MockDB.getInvestmentExpenditures();
  return expenditures.filter(e => e.storeId === storeId).sort((a, b) => b.date.localeCompare(a.date));
};

export const addInvestmentExpenditure = async (data: Partial<InvestmentExpenditure>) => {
  if (!data.storeId || !data.amount || data.amount <= 0 || !data.date || !data.category) {
    throw new Error("必須項目が不足しているか、金額が不正です");
  }

  const summary = await getStoreInvestmentSummary(data.storeId);
  if (data.amount > summary.balance) {
    throw new Error(`支出額(${data.amount}円)が現在の再投資可能残高(${summary.balance}円)を超えています`);
  }

  const expenditures = await MockDB.getInvestmentExpenditures();
  const newExpenditure: InvestmentExpenditure = {
    id: generateId("inv"),
    storeId: data.storeId,
    date: data.date,
    amount: data.amount,
    category: data.category,
    notes: data.notes || "",
    createdAt: new Date().toISOString()
  };

  expenditures.push(newExpenditure);
  await MockDB.setInvestmentExpenditures(expenditures);
  return newExpenditure;
};

export const deleteInvestmentExpenditure = async (id: string) => {
  const expenditures = await MockDB.getInvestmentExpenditures();
  const filtered = expenditures.filter(e => e.id !== id);
  if (expenditures.length === filtered.length) {
    throw new Error("支出記録が見つかりません");
  }
  await MockDB.setInvestmentExpenditures(filtered);
  return true;
};
