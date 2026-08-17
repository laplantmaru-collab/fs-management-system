// src/lib/mock-db.ts

// 型定義
export type Store = {
  id: string;
  name: string;
  openedAt: string;
  operationStatus: string; // 出店準備中 / 営業中 / 撤退
  repaymentStatus: string; // (後方互換用)
  totalFundingRequired: number; // 総出店資金
  headOfficeFunding: number; // 本部負担額
  plannedFsFunding: number; // FS募集予定額
  targetUnits: number; // 募集口数
  amountPerUnit: number; // 1口あたり金額
  bankLoanAmount: number; // 銀行融資額
  annualInterestRate?: number; // 年利 (%)
  bankLoanDate: string; // 借入日
  bankRepaymentStartDate: string; // 返済開始日
  bankRepaymentTermMonths: number; // 返済期間 (月数)
  monthlyBankRepayment: number; // 月々の予定銀行返済額
  bankLoanBalance: number; // 銀行融資残高
  bankLoanNotes: string; // 備考
  fsFeeRate: number; // FS業務報酬率 (旧 fsCooperationFeeRate)
  taxReserveRate: number; // 0.50
  reserveFundRate: number; // 0.10
  notes: string;
  createdAt: string;
  updatedAt: string;
};

export type Participant = {
  id: string;
  name: string;
  department: string;
  role: string;
  status: string;
  notes: string;
  createdAt: string;
  updatedAt: string;
};

export type Loan = {
  id: string;
  storeId: string;
  participantId: string;
  amount: number;
  repaidAmount: number;
  balance: number;
  loanedAt: string;
  status: string;
  notes?: string;
  createdAt: string;
  updatedAt: string;
};

export interface Repayment {
  id: string;
  loanId: string;
  storeId: string;
  participantId: string;
  monthlyPerformanceId: string;
  yearMonth: string;
  amount: number;
  repaidAt: string;
  notes: string;
  createdAt: string;
  updatedAt: string;
}

export interface InvestmentExpenditure {
  id: string;
  storeId: string;
  date: string;
  amount: number;
  category: string;
  notes: string;
  createdAt: string;
};

export interface PlExpenses {
  royalty?: number;
  personnel?: number;
  purchases?: number;
  rent?: number;
  utilities?: number;
  communications?: number;
  advertising?: number;
  insurance?: number;
  fees?: number;
  miscellaneous?: number;
}

export type MonthlyPerformance = {
  id: string;
  storeId: string;
  yearMonth: string;
  sales: number;
  profitBeforeFsFee: number; // FS業務報酬控除前利益
  fsFeeRate: number; // 適用されたFS業務報酬率
  fsFeeAmount: number; // FS業務報酬額
  taxReserveRate: number;
  taxReserve: number;
  bankRepayment: number; // 銀行返済総額 (principal + interest)
  principalRepayment?: number; // 元金返済額
  interestPayment?: number; // 支払利息
  reserveFundRate: number;
  reserveFundAmount: number;
  repaymentCapacity: number; // SV返済原資 (0以上の値)
  rawRepaymentCapacity?: number; // マイナスも含む元の計算値
  preliminaryFsFee?: number; // FS業務報酬（予定）
  fsFeeReduction?: number; // FS報酬減額分（資金不足補填額）
  cashDeficit?: number; // 最終資金不足額 (マイナス分をプラスにした値)
  actualRepaymentAmount: number;
  remainingRepaymentCapacity: number;
  investmentReserveContribution?: number; // 当月再投資原資 (SV返済原資のうち返済に回らなかった分)
  expenses?: PlExpenses; // PL連携用の詳細経費
  repaymentStatus: string; // (後方互換用)
  notes: string;
  externalSource: string | null;
  externalRecordId: string | null;
  createdAt: string;
  updatedAt: string;
};

// 初期データ
const initialStores: Store[] = [
  {
    id: "store-umeda-01",
    name: "梅田店",
    openedAt: "2024-04-01",
    operationStatus: "営業中",
    repaymentStatus: "返済中",
    totalFundingRequired: 20000000,
    headOfficeFunding: 10000000,
    plannedFsFunding: 10000000,
    targetUnits: 5,
    amountPerUnit: 2000000,
    bankLoanAmount: 10000000,
    annualInterestRate: 2.0,
    bankLoanDate: "2024-03-01",
    bankRepaymentStartDate: "2024-05-01",
    bankRepaymentTermMonths: 60,
    monthlyBankRepayment: 100000,
    bankLoanBalance: 10000000,
    bankLoanNotes: "日本政策金融公庫からの融資",
    fsFeeRate: 0.15,
    taxReserveRate: 0.50,
    reserveFundRate: 0.10,
    notes: "ダミー店舗",
    createdAt: new Date().toISOString(),
    updatedAt: new Date().toISOString(),
  }
];

const initialParticipants: Participant[] = [
  { id: "p-01", name: "佐藤 一郎", department: "営業部", role: "SV", status: "返済中", notes: "", createdAt: new Date().toISOString(), updatedAt: new Date().toISOString() },
  { id: "p-02", name: "鈴木 二郎", department: "営業部", role: "SV", status: "返済中", notes: "", createdAt: new Date().toISOString(), updatedAt: new Date().toISOString() },
  { id: "p-03", name: "高橋 三郎", department: "営業部", role: "SV", status: "返済中", notes: "", createdAt: new Date().toISOString(), updatedAt: new Date().toISOString() },
  { id: "p-04", name: "田中 四郎", department: "営業部", role: "SV", status: "返済中", notes: "", createdAt: new Date().toISOString(), updatedAt: new Date().toISOString() },
  { id: "p-05", name: "伊藤 五郎", department: "営業部", role: "SV", status: "返済中", notes: "", createdAt: new Date().toISOString(), updatedAt: new Date().toISOString() },
];

const initialLoans: Loan[] = initialParticipants.map(p => ({
  id: `loan-${p.id}`,
  storeId: "store-umeda-01",
  participantId: p.id,
  amount: 2000000,
  repaidAmount: 600000,
  balance: 1400000,
  loanedAt: "2024-03-15",
  status: "返済中",
  createdAt: new Date().toISOString(),
  updatedAt: new Date().toISOString(),
}));

const currentYear = new Date().getFullYear();

const initialRepayments: Repayment[] = initialLoans.map(l => ({
  id: `rep-${l.id}-01`,
  loanId: l.id,
  storeId: l.storeId,
  participantId: l.participantId,
  monthlyPerformanceId: "mp-umeda-2025-04",
  yearMonth: "2025-04",
  amount: 600000,
  repaidAt: "2025-04-10",
  notes: "初回返済",
  createdAt: new Date().toISOString(),
  updatedAt: new Date().toISOString(),
}));

const dummySales = [6500000, 7200000, 8000000];
const baseProfits = [650000, 850000, 1100000];
const months = [`${currentYear}-05`, `${currentYear}-06`, `${currentYear}-07`];
const initialMonthlyPerformances: MonthlyPerformance[] = months.map((month, index) => {
  const profit = baseProfits[index];
  const sales = dummySales[index];
  const calcBase = Math.max(profit, 0);
  const fsFee = calcBase * 0.15;
  const tax = calcBase * 0.50;
  const bizRes = calcBase * 0.10;
  const bankRep = 100000;
  const repCap = Math.max(profit - fsFee - tax - bankRep - bizRes, 0); 
  
  return {
    id: `mp-umeda-${month}`,
    storeId: "store-umeda-01",
    yearMonth: month,
    sales: sales,
    profitBeforeFsFee: profit,
    fsFeeRate: 0.15,
    fsFeeAmount: fsFee,
    taxReserveRate: 0.50,
    taxReserve: tax,
    bankRepayment: bankRep,
    principalRepayment: 80000,
    interestPayment: 20000,
    reserveFundRate: 0.10,
    reserveFundAmount: bizRes,
    repaymentCapacity: repCap,
    actualRepaymentAmount: 0,
    remainingRepaymentCapacity: repCap,
    investmentReserveContribution: 0,
    repaymentStatus: "未返済",
    notes: "ダミー実績",
    externalSource: null,
    externalRecordId: null,
    createdAt: new Date().toISOString(),
    updatedAt: new Date().toISOString(),
  };
});

// データベースオブジェクト
export const MockDB = {
  async init() {
    const FS_MOCK_DB_INITIALIZED_KEY = "FS_MOCK_DB_INITIALIZED_V13";
    if (typeof window === "undefined") return;
    if (localStorage.getItem(FS_MOCK_DB_INITIALIZED_KEY)) return;
    
    // 既存データの読み込み
    const existingStores = JSON.parse(localStorage.getItem("fs_stores") || "null");
    const existingParticipants = JSON.parse(localStorage.getItem("fs_participants") || "null");
    const existingLoans = JSON.parse(localStorage.getItem("fs_loans") || "null");
    const existingPerformances = JSON.parse(localStorage.getItem("fs_performances") || "null");
    const existingRepayments = JSON.parse(localStorage.getItem("fs_repayments") || "null");
    const existingExpenditures = JSON.parse(localStorage.getItem("fs_investment_expenditures") || "null");

    // 既存データがない場合のみ初期データを使用する
    const stores = existingStores || initialStores;
    const participants = existingParticipants || initialParticipants;
    const loans = existingLoans || initialLoans;
    const performances = existingPerformances || initialMonthlyPerformances;
    const repayments = existingRepayments || initialRepayments;
    const investmentExpenditures = existingExpenditures || [];

    // 今後マイグレーションが必要な場合は、ここで stores や loans を変換する処理を入れます
    // 例: loans = loans.map(l => ({ ...l, notes: l.notes || "" }))

    localStorage.setItem("fs_stores", JSON.stringify(stores));
    localStorage.setItem("fs_participants", JSON.stringify(participants));
    localStorage.setItem("fs_loans", JSON.stringify(loans));
    localStorage.setItem("fs_performances", JSON.stringify(performances));
    localStorage.setItem("fs_repayments", JSON.stringify(repayments));
    localStorage.setItem("fs_investment_expenditures", JSON.stringify(investmentExpenditures));
    localStorage.setItem(FS_MOCK_DB_INITIALIZED_KEY, "true");
  },

  async getStores(): Promise<Store[]> {
    await this.init();
    if (typeof window === "undefined") return [];
    return JSON.parse(localStorage.getItem("fs_stores") || "[]");
  },
  setStores: async (stores: Store[]) => {
    if (typeof window === "undefined") return;
    localStorage.setItem("fs_stores", JSON.stringify(stores));
  },
  
  async getParticipants(): Promise<Participant[]> {
    await this.init();
    if (typeof window === "undefined") return [];
    return JSON.parse(localStorage.getItem("fs_participants") || "[]");
  },
  async setParticipants(participants: Participant[]) {
    if (typeof window === "undefined") return;
    localStorage.setItem("fs_participants", JSON.stringify(participants));
  },
  
  async getLoans(): Promise<Loan[]> {
    await this.init();
    if (typeof window === "undefined") return [];
    return JSON.parse(localStorage.getItem("fs_loans") || "[]");
  },
  async setLoans(loans: Loan[]) {
    if (typeof window === "undefined") return;
    localStorage.setItem("fs_loans", JSON.stringify(loans));
  },
  
  getRepayments: async (): Promise<Repayment[]> => {
    return JSON.parse(localStorage.getItem("fs_repayments") || "[]");
  },
  setRepayments: async (repayments: Repayment[]) => {
    localStorage.setItem("fs_repayments", JSON.stringify(repayments));
  },
  
  getInvestmentExpenditures: async (): Promise<InvestmentExpenditure[]> => {
    return JSON.parse(localStorage.getItem("fs_investment_expenditures") || "[]");
  },
  setInvestmentExpenditures: async (expenditures: InvestmentExpenditure[]) => {
    localStorage.setItem("fs_investment_expenditures", JSON.stringify(expenditures));
  },
  
  async getMonthlyPerformances(): Promise<MonthlyPerformance[]> {
    await this.init();
    if (typeof window === "undefined") return [];
    const performances: MonthlyPerformance[] = JSON.parse(localStorage.getItem("fs_performances") || "[]");
    
    // フォールバック処理: 新しいFS業務報酬補填ロジックに基づく再計算
    return performances.map(p => {
      const profit = p.profitBeforeFsFee || 0;
      const fsFeeRate = p.fsFeeRate || 0;
      
      const preliminaryFsFee = Math.max(profit, 0) * fsFeeRate;
      const availableBeforeFsFee = profit - (p.taxReserve || 0) - (p.bankRepayment || 0) - (p.reserveFundAmount || 0);
      const actualFsFee = Math.min(preliminaryFsFee, Math.max(availableBeforeFsFee, 0));
      const fsFeeReduction = preliminaryFsFee - actualFsFee;
      
      const deficit = Math.max(-availableBeforeFsFee, 0);
      const repCap = Math.max(availableBeforeFsFee - actualFsFee, 0);
      
      let remaining = p.remainingRepaymentCapacity;
      if (repCap === 0) {
        remaining = 0;
      } else if (remaining === undefined) {
        remaining = repCap;
      }

      return {
        ...p,
        preliminaryFsFee,
        fsFeeReduction,
        fsFeeAmount: actualFsFee,
        repaymentCapacity: repCap,
        cashDeficit: deficit,
        remainingRepaymentCapacity: remaining,
      };
    });
  },
  async setMonthlyPerformances(performances: MonthlyPerformance[]) {
    if (typeof window === "undefined") return;
    localStorage.setItem("fs_performances", JSON.stringify(performances));
  },
  
  // 初期化リセット用
  resetData: async () => {
    localStorage.removeItem("FS_MOCK_DB_INITIALIZED_V12");
    await MockDB.init();
  }
};
