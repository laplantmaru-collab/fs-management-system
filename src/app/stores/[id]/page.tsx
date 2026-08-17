"use client";

import { useEffect, useState, use } from "react";
import Link from "next/link";
import { getStoreDetails, registerMonthlyPerformance, executeMonthlyRepayment, updateStore, updateMonthlyPerformance, deleteMonthlyPerformance, cancelMonthlyRepayment, getStoreInvestmentSummary, getInvestmentExpenditures, addInvestmentExpenditure, deleteInvestmentExpenditure, deleteStore, addLoan, getParticipants, deleteLoan } from "@/lib/api";
import { parseCsvLines, mapLMarkCsv, parseLMarkCsv, ParsedCsvRow } from "@/lib/csv-parser";
import { LineChart, Line, XAxis, YAxis, CartesianGrid, Tooltip, Legend, ResponsiveContainer } from 'recharts';
import { Users, ArrowLeft, CheckCircle2, AlertCircle, TrendingUp, Calendar, Building, Landmark, Plus, X, Edit, Trash2, Undo2, Settings, ArrowRight, ArrowDown, PiggyBank, ReceiptText, Upload } from "lucide-react";
import clsx from "clsx";

type StoreDetails = Awaited<ReturnType<typeof getStoreDetails>>;

export default function StoreDetailPage({ params }: { params: Promise<{ id: string }> }) {
  const resolvedParams = use(params);
  const storeId = resolvedParams.id;
  const [data, setData] = useState<StoreDetails | null>(null);
  const [loading, setLoading] = useState(true);

  // Modal states
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [yearMonth, setYearMonth] = useState(() => {
    const d = new Date();
    return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`;
  });
  const [sales, setSales] = useState("");
  const [profitBeforeFsFee, setProfitBeforeFsFee] = useState("");
  const [bankRepayment, setBankRepayment] = useState(""); // 合算表示用
  const [principalRepayment, setPrincipalRepayment] = useState("");
  const [interestPayment, setInterestPayment] = useState("");
  const [notes, setNotes] = useState("");
  const [expenses, setExpenses] = useState<any>(undefined);

  // CSV states
  const [importMode, setImportMode] = useState<"manual" | "csv">("manual");
  const [csvPreview, setCsvPreview] = useState<ParsedCsvRow | null>(null);
  const [parsedCsvData, setParsedCsvData] = useState<ParsedCsvRow[]>([]);
  const [selectedCsvMonth, setSelectedCsvMonth] = useState("");
  const [selectedCsvYear, setSelectedCsvYear] = useState(() => new Date().getFullYear());
  const [csvError, setCsvError] = useState("");
  const [isDuplicateWarning, setIsDuplicateWarning] = useState(false);

  const [isStoreEditModalOpen, setIsStoreEditModalOpen] = useState(false);
  const [storeEditData, setStoreEditData] = useState<any>({});
  const [editingPerformanceId, setEditingPerformanceId] = useState<string | null>(null);

  const [isConfirmOpen, setIsConfirmOpen] = useState(false);
  const [previewDistributions, setPreviewDistributions] = useState<any[]>([]);
  const [executionAmountPreview, setExecutionAmountPreview] = useState(0);

  // Investment Reserve states
  const [investmentSummary, setInvestmentSummary] = useState({ totalContribution: 0, totalExpenditure: 0, balance: 0 });
  const [expenditures, setExpenditures] = useState<any[]>([]);
  const [isInvestmentModalOpen, setIsInvestmentModalOpen] = useState(false);
  const [invDate, setInvDate] = useState(() => new Date().toISOString().split("T")[0]);
  const [invAmount, setInvAmount] = useState("");
  const [invCategory, setInvCategory] = useState("設備投資");
  const [invNotes, setInvNotes] = useState("");

  // Add Loan states
  const [isAddLoanModalOpen, setIsAddLoanModalOpen] = useState(false);
  const [allParticipants, setAllParticipants] = useState<any[]>([]);
  const [newLoanParticipantId, setNewLoanParticipantId] = useState("");
  const [newLoanAmount, setNewLoanAmount] = useState("");
  const [newLoanDate, setNewLoanDate] = useState(() => new Date().toISOString().split("T")[0]);

  const loadData = () => {
    setLoading(true);
    Promise.all([
      getStoreDetails(storeId),
      getStoreInvestmentSummary(storeId),
      getInvestmentExpenditures(storeId),
      getParticipants()
    ]).then(([res, invSummary, invExp, participantsRes]) => {
      setData(res);
      setInvestmentSummary(invSummary);
      setExpenditures(invExp);
      setAllParticipants(participantsRes);
      setLoading(false);
    }).catch(e => {
      console.error(e);
      setLoading(false);
    });
  };

  const handleAddLoan = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newLoanParticipantId || !newLoanAmount || !newLoanDate || !data) return;
    
    const amountNum = Number(newLoanAmount);
    const planned = data.store.plannedFsFunding || 0;
    const currentTotal = data.fsLoanFunding || 0;
    
    if (planned > 0 && (currentTotal + amountNum) > planned) {
      const overAmount = (currentTotal + amountNum) - planned;
      const confirmMsg = `【注意】\nこの貸付額を追加すると、店舗のFS貸付予定枠（${planned.toLocaleString()}円）を ${overAmount.toLocaleString()}円 超過します。\n\n本当に登録してもよろしいですか？`;
      if (!window.confirm(confirmMsg)) {
        return;
      }
    }

    try {
      await addLoan({
        storeId,
        participantId: newLoanParticipantId,
        amount: amountNum,
        loanedAt: newLoanDate
      });
      setIsAddLoanModalOpen(false);
      setNewLoanParticipantId("");
      setNewLoanAmount("");
      loadData();
    } catch (e: any) {
      alert(e.message || "追加に失敗しました");
    }
  };

  const handleDeleteLoan = async (loanId: string) => {
    if (!window.confirm("この貸付登録を削除してもよろしいですか？（実行済みの返済履歴などがある場合は削除できません）")) return;
    try {
      await deleteLoan(loanId);
      loadData();
    } catch (e: any) {
      alert(e.message || "削除に失敗しました");
    }
  };

  useEffect(() => {
    loadData();
  }, [storeId]);

  if (loading) return <div className="flex justify-center items-center h-64">Loading...</div>;
  if (!data) return <div className="text-center p-8 text-slate-500">店舗が見つかりませんでした</div>;

  const { store, fsLoanFunding, totalRepaid, totalBalance, participants, performances, repaymentInfo } = data;
  const { latestPerformance, remainingRepaymentCapacity, repayableAmountThisMonth, distribution, overallRepaymentStatus, monthlyRepaymentStatus, totalFsFeeAmount } = repaymentInfo;

  // ステータス表示マッピング
  const overallStatusLabel = {
    not_started: "返済前",
    repaying: "返済中",
    completed: "完済"
  }[overallRepaymentStatus] || "不明";

  const monthlyStatusLabel = {
    not_calculated: "未計算",
    no_capacity: "返済原資0円・不足なし",
    cash_deficit: "資金不足あり",
    available: "返済可能",
    partially_repaid: "一部返済済",
    repaid: "返済完了"
  }[monthlyRepaymentStatus] || "不明";

  // グラフ用データ整形
  let currentBalance = totalBalance;
  
  // performances はAPI側で古い順 (昇順) にソートされています
  // 最新の月末残高から逆算するため、一度新しい順 (降順) にして処理します
  const reversedPerformances = [...performances].reverse();
  
  const chartDataReversed = reversedPerformances.map(p => {
    const dataPoint = {
      name: p.yearMonth,
      売上: p.sales,
      FS控除前利益: p.profitBeforeFsFee,
      SV返済原資: p.repaymentCapacity,
      実績返済額: p.actualRepaymentAmount,
      // その月の月末時点の残高
      FS貸付残高: currentBalance
    };
    // 1つ古い月の月末残高を逆算（この月の返済額を足し戻す）
    currentBalance += p.actualRepaymentAmount;
    return dataPoint;
  });
  
  // 描画用に古い順 (左から右) に戻す
  const chartData = chartDataReversed.reverse();

  // FS返済予定額と返済後再投資見込額の計算
  const plannedFsRepaymentAmount = Math.min(remainingRepaymentCapacity, totalBalance);
  const estimatedInvestmentReserve = Math.max(remainingRepaymentCapacity - plannedFsRepaymentAmount, 0);

  // プレビュー計算用 (赤字の場合は0をベースに計算)
  const profitInput = parseInt(profitBeforeFsFee) || 0;
  const principalInput = parseInt(principalRepayment) || 0;
  const interestInput = parseInt(interestPayment) || 0;
  const calcBase = Math.max(profitInput, 0);
  
  const previewTax = calcBase * store.taxReserveRate;
  const previewReserveFund = calcBase * store.reserveFundRate;
  const previewBankRep = bankRepayment !== "" ? (parseInt(bankRepayment) || 0) : (principalInput + interestInput);
  
  const previewFsFeePreliminary = calcBase * store.fsFeeRate;
  const previewAvailableBeforeFsFee = profitInput - previewTax - previewBankRep - previewReserveFund;
  const previewActualFsFee = Math.min(previewFsFeePreliminary, Math.max(previewAvailableBeforeFsFee, 0));
  const previewFsFeeReduction = previewFsFeePreliminary - previewActualFsFee;
  
  const previewCashDeficit = Math.max(-previewAvailableBeforeFsFee, 0);
  const previewRepCap = Math.max(previewAvailableBeforeFsFee - previewActualFsFee, 0);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!yearMonth) return;

    try {
      if (editingPerformanceId) {
        await updateMonthlyPerformance(editingPerformanceId, {
          yearMonth,
          sales: parseInt(sales) || 0,
          profitBeforeFsFee: profitInput,
          bankRepayment: previewBankRep,
          expenses,
          notes
        });
      } else {
        await registerMonthlyPerformance({
          storeId: store.id,
          yearMonth,
          sales: parseInt(sales) || 0,
          profitBeforeFsFee: profitInput,
          principalRepayment: principalInput,
          interestPayment: interestInput,
          bankRepayment: previewBankRep,
          expenses,
          notes
        });
      }

      setIsModalOpen(false);
      setEditingPerformanceId(null);
      setYearMonth(""); setSales(""); setProfitBeforeFsFee(""); setPrincipalRepayment(""); setInterestPayment(""); setBankRepayment(""); setNotes(""); setExpenses(undefined);
      setCsvPreview(null); setParsedCsvData([]); setSelectedCsvMonth(""); setImportMode("manual"); setIsDuplicateWarning(false);
      loadData();
    } catch (err: any) {
      alert(err.message);
    }
  };

  const handleOpenAddPerformance = () => {
    setEditingPerformanceId(null);
    setBankRepayment(""); // 自動入力はせず手動にするか、目安を入れるか
    setPrincipalRepayment("");
    setInterestPayment("");
    const d = new Date();
    setYearMonth(`${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`);
    setSales(""); setProfitBeforeFsFee(""); setNotes(""); setExpenses(undefined);
    setImportMode("manual"); setCsvPreview(null); setParsedCsvData([]); setSelectedCsvMonth(""); setCsvError(""); setIsDuplicateWarning(false);
    setIsModalOpen(true);
  };

  const handleOpenEditPerformance = (p: any) => {
    setEditingPerformanceId(p.id);
    setYearMonth(p.yearMonth);
    setSales(String(p.sales));
    setProfitBeforeFsFee(String(p.profitBeforeFsFee));
    setPrincipalRepayment(String(p.principalRepayment || 0));
    setInterestPayment(String(p.interestPayment || 0));
    setBankRepayment(String(p.bankRepayment));
    setNotes(p.notes);
    setExpenses(p.expenses);
    setImportMode("manual");
    setIsModalOpen(true);
  };

  const handleFileUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    setCsvError("");
    setIsDuplicateWarning(false);

    const reader = new FileReader();
    reader.onload = (event) => {
      try {
        const text = event.target?.result as string;
        const lines = parseCsvLines(text);
        const parsedData = parseLMarkCsv(lines);
        
        if (parsedData.length === 0) {
          throw new Error("CSVからデータが見つかりませんでした");
        }

        setParsedCsvData(parsedData);

        // デフォルトで最初の月を選択
        const firstRow = parsedData[0];
        
        // 縦持ちCSVの場合、店舗名は空になる可能性があるため厳密チェックを緩和するか、
        // isHorizontalの判定結果に依存するが、ここではもしCSV側に店舗名があればチェックする形にする。
        if (firstRow.storeName && !firstRow.storeName.includes(store.name) && !store.name.includes(firstRow.storeName)) {
          setCsvError(`警告: CSV内の店舗名(${firstRow.storeName})と現在の店舗(${store.name})が一致しない可能性があります`);
        }

        applyCsvRow(firstRow, selectedCsvYear);
        setSelectedCsvMonth(firstRow.yearMonth);

      } catch (err: any) {
        setCsvError(err.message || "CSVの読み込みに失敗しました");
      }
    };
    reader.readAsText(file, "UTF-8");
  };

  const applyCsvRow = (row: ParsedCsvRow, year: number) => {
    let normalizedYm = row.yearMonth;
    // 年が含まれていない場合 (ハイフンがない場合など) は指定された年と結合して YYYY-MM に正規化
    if (!normalizedYm.includes("-") && normalizedYm.length <= 3) {
      const monthNum = parseInt(normalizedYm.replace(/[^0-9]/g, '')) || 1;
      normalizedYm = `${year}-${String(monthNum).padStart(2, '0')}`;
    }

    setCsvPreview(row);
    setYearMonth(normalizedYm);
    setSales(String(row.sales));
    setProfitBeforeFsFee(String(row.profit));
    setExpenses(row.expenses);

    if (performances.some(p => p.yearMonth === normalizedYm)) {
      setIsDuplicateWarning(true);
    } else {
      setIsDuplicateWarning(false);
    }
  };

  const handleCsvMonthChange = (e: React.ChangeEvent<HTMLSelectElement>) => {
    const ym = e.target.value;
    setSelectedCsvMonth(ym);
    const row = parsedCsvData.find(r => r.yearMonth === ym);
    if (row) {
      applyCsvRow(row, selectedCsvYear);
    }
  };

  const handleCsvYearChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const year = parseInt(e.target.value) || new Date().getFullYear();
    setSelectedCsvYear(year);
    if (selectedCsvMonth) {
      const row = parsedCsvData.find(r => r.yearMonth === selectedCsvMonth);
      if (row) {
        applyCsvRow(row, year);
      }
    }
  };

  const handleDeletePerformance = async (p: any) => {
    if (p.actualRepaymentAmount > 0) {
      alert("この月は返済実績が確定済みのため削除できません");
      return;
    }
    if (!window.confirm(`${p.yearMonth}の月次実績を削除しますか？`)) return;
    try {
      await deleteMonthlyPerformance(p.id);
      loadData();
    } catch (e: any) {
      alert(e.message);
    }
  };

  const handleCancelRepayment = async (p: any) => {
    if (!window.confirm(`${p.yearMonth}の返済実績をすべて取り消し、各参加者の貸付残高を返済前の状態に戻します。よろしいですか？`)) return;
    try {
      await cancelMonthlyRepayment(p.id, "system", "UIからの手動取り消し");
      loadData();
    } catch (e: any) {
      alert("取消に失敗しました: " + e.message);
    }
  };

  const handleDeleteStore = async () => {
    if (!window.confirm(`店舗「${store.name}」を完全に削除しますか？\n関連する貸付や月次実績が存在する場合は削除できません。`)) return;
    try {
      await deleteStore(store.id);
      window.location.href = "/stores";
    } catch (e: any) {
      alert("削除に失敗しました: " + e.message);
    }
  };

  const handleOpenStoreEdit = () => {
    setStoreEditData({
      name: store.name,
      openedAt: store.openedAt,
      operationStatus: store.operationStatus,
      totalFundingRequired: store.totalFundingRequired,
      headOfficeFunding: store.headOfficeFunding,
      plannedFsFunding: store.plannedFsFunding,
      targetUnits: store.targetUnits,
      amountPerUnit: store.amountPerUnit,
      bankLoanAmount: store.bankLoanAmount,
      bankLoanDate: store.bankLoanDate,
      bankRepaymentStartDate: store.bankRepaymentStartDate,
      bankRepaymentTermMonths: store.bankRepaymentTermMonths,
      monthlyBankRepayment: store.monthlyBankRepayment,
      bankLoanNotes: store.bankLoanNotes,
      fsFeeRate: (store.fsFeeRate * 100).toFixed(0),
      taxReserveRate: (store.taxReserveRate * 100).toFixed(0),
      reserveFundRate: (store.reserveFundRate * 100).toFixed(0),
      notes: store.notes
    });
    setIsStoreEditModalOpen(true);
  };

  const handleStoreEditSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      await updateStore(store.id, {
        ...storeEditData,
        fsFeeRate: storeEditData.fsFeeRate / 100,
        taxReserveRate: storeEditData.taxReserveRate / 100,
        reserveFundRate: storeEditData.reserveFundRate / 100,
      });
      setIsStoreEditModalOpen(false);
      loadData();
    } catch (err: any) {
      alert(err.message);
    }
  };

  const handleOpenConfirm = () => {
    if (!latestPerformance || remainingRepaymentCapacity <= 0 || totalBalance <= 0) return;

    const execAmount = Math.min(remainingRepaymentCapacity, totalBalance);
    setExecutionAmountPreview(execAmount);

    const dists = participants.filter(p => p.loan.balance > 0).map(p => {
      const ratio = p.loan.balance / totalBalance;
      const theoretical = execAmount * ratio;
      const floorAmount = Math.floor(theoretical);
      return {
        participantId: p.id,
        name: p.name,
        balance: p.loan.balance,
        ratio,
        fraction: theoretical - floorAmount,
        finalAmount: floorAmount
      };
    });

    const distributedSum = dists.reduce((s, d) => s + d.finalAmount, 0);
    const diff = execAmount - distributedSum;

    if (diff > 0) {
      dists.sort((a, b) => {
        if (Math.abs(b.fraction - a.fraction) > 0.0001) return b.fraction - a.fraction;
        return b.balance - a.balance;
      });
      for (let i = 0; i < diff; i++) {
        dists[i % dists.length].finalAmount += 1;
      }
    }
    
    // Sort by ID to restore display order
    dists.sort((a, b) => (a.participantId || "").localeCompare(b.participantId || ""));
    
    setPreviewDistributions(dists);
    setIsConfirmOpen(true);
  };

  const handleExecuteRepayment = async () => {
    if (!latestPerformance) return;
    try {
      await executeMonthlyRepayment(store.id, latestPerformance.yearMonth);
      setIsConfirmOpen(false);
      loadData();
    } catch (e: any) {
      alert("返済実行に失敗しました: " + e.message);
    }
  };

  const handleAddInvestmentExpenditure = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      await addInvestmentExpenditure({
        storeId,
        date: invDate,
        amount: parseInt(invAmount) || 0,
        category: invCategory,
        notes: invNotes
      });
      setIsInvestmentModalOpen(false);
      setInvAmount(""); setInvNotes("");
      loadData();
    } catch (err: any) {
      alert(err.message);
    }
  };

  const handleDeleteExpenditure = async (id: string) => {
    if (!window.confirm("この支出記録を削除しますか？\n残高が復元されます。")) return;
    try {
      await deleteInvestmentExpenditure(id);
      loadData();
    } catch (e: any) {
      alert(e.message);
    }
  };

  // 完済予測
  const recent3 = [...performances].slice(0, 3);
  const avgCapacity = recent3.length > 0 ? recent3.reduce((s, p) => s + p.repaymentCapacity, 0) / recent3.length : 0;
  let monthsToComplete = -1;
  let expectedCompletionDate = "";
  if (avgCapacity > 0 && totalBalance > 0) {
    monthsToComplete = totalBalance / avgCapacity;
    const today = new Date();
    today.setMonth(today.getMonth() + Math.ceil(monthsToComplete));
    expectedCompletionDate = `${today.getFullYear()}年${today.getMonth() + 1}月頃`;
  }

  const canRepay = remainingRepaymentCapacity > 0 && totalBalance > 0;

  return (
    <div className="pb-16">
      <div className="mb-6">
        <Link href="/stores" className="text-sm text-slate-500 hover:text-blue-600 flex items-center gap-1 w-fit mb-4">
          <ArrowLeft size={16} /> 一覧へ戻る
        </Link>
        <div className="flex justify-between items-end">
          <div>
            <h1 className="text-3xl font-bold text-slate-900 flex items-center gap-3">
              {store.name}
              <span className="text-sm font-medium px-2.5 py-0.5 rounded-full bg-slate-100 text-slate-600 border border-slate-200">
                {store.operationStatus}
              </span>
              <span className={clsx(
                "text-sm font-medium px-2.5 py-0.5 rounded-full border",
                overallRepaymentStatus === "completed" ? "bg-emerald-50 text-emerald-600 border-emerald-200" :
                overallRepaymentStatus === "repaying" ? "bg-blue-50 text-blue-600 border-blue-200" :
                "bg-slate-50 text-slate-500 border-slate-200"
              )}>
                FS全体: {overallStatusLabel}
              </span>
            </h1>
            <p className="text-sm text-slate-500 mt-2 flex items-center gap-2">
              <Calendar size={14} /> 開業日: {store.openedAt}
            </p>
          </div>
          <div className="flex gap-3">
            <button onClick={handleOpenStoreEdit} className="btn-secondary flex items-center gap-2 bg-white border border-slate-200 px-4 py-2 rounded-md hover:bg-slate-50 text-slate-700 shadow-sm transition-colors text-sm font-medium">
              <Settings size={16} /> 店舗情報を編集
            </button>
            <button onClick={handleOpenAddPerformance} className="btn-primary flex items-center gap-2">
              <Plus size={16} /> 月次実績を登録
            </button>
          </div>
        </div>
      </div>

      {/* 資金構成サマリー */}
      <div className="card mb-8 p-0 overflow-hidden">
        <h2 className="card-header bg-slate-50 border-b border-slate-100 flex items-center gap-2 m-0 p-5">
          <Landmark size={18} className="text-slate-500" /> 店舗の資金構成
        </h2>
        <div className="p-6">
          <div className="flex flex-col gap-6">
            <div className="bg-slate-800 text-white rounded-lg p-5 flex justify-between items-center relative z-10">
              <div>
                <p className="text-slate-400 text-sm font-medium mb-1">総出店資金</p>
                <p className="text-3xl font-bold">{(store.totalFundingRequired || 0).toLocaleString()}円</p>
              </div>
            </div>
            
            <div className="grid grid-cols-1 md:grid-cols-2 gap-6 relative pl-6">
              {/* 接続線 */}
              <div className="absolute left-3 top-[-24px] bottom-[50%] w-px bg-slate-300"></div>
              <div className="absolute left-3 top-[24px] w-4 h-px bg-slate-300"></div>
              <div className="absolute left-3 top-[100px] md:top-[24px] w-4 h-px bg-slate-300"></div>
              
              <div className="card p-5 border-slate-200 shadow-sm relative">
                <p className="stat-label flex items-center gap-1"><Building size={16} /> 融資調達分</p>
                <p className="text-2xl font-bold text-slate-900">{(store.headOfficeFunding || 0).toLocaleString()}円</p>
                <div className="mt-3 pt-3 border-t border-slate-100 flex justify-between text-sm">
                  <span className="text-slate-500">融資残高</span>
                  <span className="font-semibold text-slate-700">{(store.bankLoanBalance || 0).toLocaleString()}円</span>
                </div>
              </div>
              
              <div className="card p-5 border-blue-200 shadow-sm bg-blue-50/30 relative">
                <p className="stat-label flex items-center gap-1 text-blue-600"><Users size={16} /> FS貸付分</p>
                <p className="text-2xl font-bold text-blue-600">{fsLoanFunding.toLocaleString()}円</p>
                <div className="mt-3 pt-3 border-t border-blue-100 flex justify-between text-sm">
                  <span className="text-slate-500">FS返済済</span>
                  <span className="font-medium text-slate-600">{totalRepaid.toLocaleString()}円</span>
                </div>
                <div className="mt-2 flex justify-between text-sm">
                  <span className="font-medium text-blue-800">FS貸付残高</span>
                  <span className="font-bold text-blue-800">{totalBalance.toLocaleString()}円</span>
                </div>
              </div>
            </div>

            {/* FS業務報酬サマリー */}
            <div className="bg-slate-50 border border-slate-100 rounded-lg p-5 mt-2 flex items-center justify-between">
              <div className="flex items-center gap-3">
                <div className="bg-purple-100 p-2 rounded-md">
                  <TrendingUp size={18} className="text-purple-600" />
                </div>
                <div>
                  <p className="text-sm font-medium text-slate-500">当月FS業務報酬</p>
                  <p className="text-xl font-bold text-slate-800">
                    {(latestPerformance?.fsFeeAmount || 0).toLocaleString()}円
                  </p>
                </div>
              </div>
              <div className="text-right">
                <p className="text-sm font-medium text-slate-500">累計FS業務報酬</p>
                <p className="text-xl font-bold text-purple-700">
                  {totalFsFeeAmount.toLocaleString()}円
                </p>
              </div>
            </div>
            {/* 再投資サマリー */}
            <div className="bg-emerald-50 border border-emerald-100 rounded-lg p-5 mt-2 flex items-center justify-between">
              <div className="flex items-center gap-3">
                <div className="bg-emerald-100 p-2 rounded-md">
                  <PiggyBank size={18} className="text-emerald-600" />
                </div>
                <div>
                  <p className="text-sm font-medium text-emerald-800">現在再投資可能残高</p>
                  <p className="text-2xl font-bold text-emerald-700">
                    {investmentSummary.balance.toLocaleString()}<span className="text-sm font-medium ml-1">円</span>
                  </p>
                </div>
              </div>
              <div className="text-right text-sm">
                <p className="text-emerald-700/80 mb-1">
                  累計積立: <span className="font-semibold text-emerald-800">{investmentSummary.totalContribution.toLocaleString()}円</span>
                </p>
                <p className="text-emerald-700/80">
                  累計支出: <span className="font-semibold text-emerald-800">{investmentSummary.totalExpenditure.toLocaleString()}円</span>
                </p>
              </div>
            </div>
          </div>
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6 mb-8">
        {/* 返済状況判定 */}
        <div className={clsx(
          "card relative overflow-hidden",
          canRepay ? "border-emerald-200 shadow-sm shadow-emerald-100" : "border-slate-200"
        )}>
          {canRepay && <div className="absolute top-0 left-0 w-1 h-full bg-emerald-500"></div>}
          
          <h2 className="card-header flex items-center justify-between">
            <span>今月のFS返済ステータス</span>
            <span className={clsx(
              "inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-sm font-bold",
              monthlyRepaymentStatus === "available" ? "bg-emerald-100 text-emerald-700" :
              monthlyRepaymentStatus === "repaid" ? "bg-blue-100 text-blue-700" :
              monthlyRepaymentStatus === "partially_repaid" ? "bg-amber-100 text-amber-700" :
              monthlyRepaymentStatus === "cash_deficit" ? "bg-red-100 text-red-700" :
              monthlyRepaymentStatus === "no_capacity" ? "bg-slate-100 text-slate-500" :
              "bg-slate-100 text-slate-600"
            )}>
              {monthlyRepaymentStatus === "available" && <CheckCircle2 size={16} />}
              {monthlyRepaymentStatus === "cash_deficit" && <AlertCircle size={16} />}
              {monthlyStatusLabel}
            </span>
          </h2>
          
          <div className="mb-6 bg-slate-50 rounded-lg p-4 border border-slate-100">
            {latestPerformance ? (
              <div className="space-y-2 text-sm">
                <div className="flex justify-between border-b border-slate-200 pb-2 mb-2">
                  <span className="text-slate-500">対象年月</span>
                  <span className="font-semibold">{latestPerformance.yearMonth}</span>
                </div>
                <div className="flex justify-between">
                  <span className="text-slate-500">売上</span>
                  <span>{latestPerformance.sales.toLocaleString()}円</span>
                </div>
                <div className="flex justify-between">
                  <span className="text-slate-500">FS業務報酬控除前利益</span>
                  <span className={latestPerformance.profitBeforeFsFee < 0 ? "text-red-500" : ""}>
                    {latestPerformance.profitBeforeFsFee.toLocaleString()}円
                  </span>
                </div>
                <div className="flex justify-between text-purple-700 bg-purple-50 px-2 py-1 -mx-2 rounded">
                  <span className="font-medium">FS業務報酬 (当月)</span>
                  <span className="font-bold">{latestPerformance.fsFeeAmount.toLocaleString()}円</span>
                </div>
                <div className="flex justify-between font-medium text-emerald-700 pt-2 border-t border-slate-200 mt-2">
                  <span>SV返済原資 (算出額)</span>
                  <span>{latestPerformance.repaymentCapacity.toLocaleString()}円</span>
                </div>
                {latestPerformance.cashDeficit && latestPerformance.cashDeficit > 0 ? (
                  <div className="flex justify-between font-bold text-red-600">
                    <span className="flex items-center gap-1"><AlertCircle size={14}/>資金不足</span>
                    <span>{latestPerformance.cashDeficit.toLocaleString()}円</span>
                  </div>
                ) : null}
                {latestPerformance.actualRepaymentAmount > 0 ? (
                  <>
                    <div className="flex justify-between text-blue-600">
                      <span>FS返済実績</span>
                      <span>{latestPerformance.actualRepaymentAmount.toLocaleString()}円</span>
                    </div>
                    <div className="flex justify-between font-bold text-emerald-700 text-sm pt-2 mt-2">
                      <span className="flex items-center gap-1"><PiggyBank size={14}/>再投資原資 (積立額)</span>
                      <span>{(latestPerformance.investmentReserveContribution || 0).toLocaleString()}円</span>
                    </div>
                  </>
                ) : (
                  <>
                    <div className="flex justify-between text-blue-600">
                      <span>FS返済予定額</span>
                      <span>{plannedFsRepaymentAmount.toLocaleString()}円</span>
                    </div>
                    <div className="flex justify-between text-emerald-600/80">
                      <span>返済後再投資見込額</span>
                      <span>{estimatedInvestmentReserve.toLocaleString()}円</span>
                    </div>
                  </>
                )}
              </div>
            ) : (
              <p className="text-sm text-slate-500 text-center py-4">今月の月次実績は未登録です</p>
            )}
          </div>
          
          <button 
            onClick={handleOpenConfirm}
            className={clsx(
              "w-full py-2.5 rounded-md font-medium text-center transition-colors",
              canRepay ? "bg-emerald-600 text-white hover:bg-emerald-700" : "bg-slate-100 text-slate-400 cursor-not-allowed"
            )}
            disabled={!canRepay}
          >
            {canRepay ? "返済を実行する" : "原資がありません"}
          </button>

          {/* 利益配分フローの可視化 */}
          {latestPerformance && (
            <div className="mt-6 border-t border-slate-100 pt-6">
              <h3 className="text-sm font-bold text-slate-700 mb-4 flex items-center gap-2">
                <ArrowDown size={16} className="text-slate-400" />
                当月の利益配分フロー
              </h3>
              <div className="bg-slate-50 p-4 rounded-lg border border-slate-200 text-xs text-slate-600 font-medium">
                <div className="flex justify-between py-1">
                  <span>FS業務報酬控除前利益</span>
                  <span className="text-slate-900">{latestPerformance.profitBeforeFsFee.toLocaleString()}円</span>
                </div>
                <div className="flex justify-between py-1 pl-4 text-slate-500 border-l-2 border-slate-200 ml-2">
                  <span>FS業務報酬（予定）</span>
                  <span>{(latestPerformance.preliminaryFsFee ?? latestPerformance.fsFeeAmount).toLocaleString()}円</span>
                </div>
                <div className="flex justify-between py-1 pl-4 text-red-500 border-l-2 border-slate-200 ml-2">
                  <span>− 税金準備</span>
                  <span>{latestPerformance.taxReserve.toLocaleString()}円</span>
                </div>
                <div className="flex justify-between py-1 pl-4 text-red-500 border-l-2 border-slate-200 ml-2">
                  <span>− 銀行返済 (元金 + 利息)</span>
                  <span>{latestPerformance.bankRepayment.toLocaleString()}円</span>
                </div>
                { ((latestPerformance.principalRepayment || 0) > 0 || (latestPerformance.interestPayment || 0) > 0) && (
                  <div className="text-xs text-slate-400 pl-8 pb-1 border-l-2 border-slate-200 ml-2">
                    (内訳: 元金 {(latestPerformance.principalRepayment || 0).toLocaleString()}円 / 利息 {(latestPerformance.interestPayment || 0).toLocaleString()}円)
                  </div>
                )}
                <div className="flex justify-between py-1 pl-4 text-red-500 border-l-2 border-slate-200 ml-2">
                  <span>− 予備金積立</span>
                  <span>{latestPerformance.reserveFundAmount.toLocaleString()}円</span>
                </div>
                <div className="flex justify-between py-1 pl-4 text-red-500 border-l-2 border-slate-200 ml-2 border-t border-slate-100 mt-1 pt-1">
                  <span>− FS業務報酬（実支給）</span>
                  <span>{latestPerformance.fsFeeAmount.toLocaleString()}円</span>
                </div>
                {((latestPerformance.fsFeeReduction || 0) > 0) && (
                  <div className="flex justify-between py-1 pl-8 text-amber-600 border-l-2 border-slate-200 ml-2 text-xs">
                    <span>↳ 資金不足補填充当分</span>
                    <span>▲ {(latestPerformance.fsFeeReduction || 0).toLocaleString()}円</span>
                  </div>
                )}
                {((latestPerformance.cashDeficit || 0) > 0) && (
                  <div className="flex justify-between py-1 pl-4 text-red-600 font-medium border-l-2 border-slate-200 ml-2 text-xs mt-1 pb-1">
                    <span>最終資金不足</span>
                    <span>{(latestPerformance.cashDeficit || 0).toLocaleString()}円</span>
                  </div>
                )}
                <div className="flex justify-between py-2 border-t border-slate-200 font-bold text-slate-800">
                  <span>SV返済原資</span>
                  <span>{latestPerformance.repaymentCapacity.toLocaleString()}円</span>
                </div>
                {latestPerformance.actualRepaymentAmount > 0 ? (
                  <>
                    <div className="flex justify-between py-1 pl-4 text-blue-600 border-l-2 border-slate-200 ml-2 pb-2">
                      <span>− FS返済実績</span>
                      <span>{latestPerformance.actualRepaymentAmount.toLocaleString()}円</span>
                    </div>
                    <div className="flex justify-between py-2 border-t border-slate-200 font-bold text-emerald-700 bg-emerald-50 px-2 -mx-2 rounded">
                      <span>再投資原資</span>
                      <span>{(latestPerformance.investmentReserveContribution || 0).toLocaleString()}円</span>
                    </div>
                  </>
                ) : (
                  <>
                    <div className="flex justify-between py-1 pl-4 text-blue-500 border-l-2 border-slate-200 ml-2">
                      <span>FS返済予定額</span>
                      <span>{plannedFsRepaymentAmount.toLocaleString()}円</span>
                    </div>
                    <div className="flex justify-between py-1 pl-4 text-emerald-600/80 border-l-2 border-slate-200 ml-2 pb-2">
                      <span>返済後再投資見込額</span>
                      <span>{estimatedInvestmentReserve.toLocaleString()}円</span>
                    </div>
                  </>
                )}
                {latestPerformance.cashDeficit && latestPerformance.cashDeficit > 0 ? (
                  <div className="flex justify-between py-2 border-t border-red-200 font-bold text-red-700 bg-red-50 px-2 -mx-2 rounded mt-2">
                    <span className="flex items-center gap-1"><AlertCircle size={14}/>資金不足</span>
                    <span>▲ {latestPerformance.cashDeficit.toLocaleString()}円</span>
                  </div>
                ) : null}
              </div>
            </div>
          )}
        </div>
        
        {/* 完済予測 */}
        <div className="card flex flex-col">
          <h2 className="card-header flex items-center gap-2">
            <TrendingUp size={18} className="text-blue-500" /> FS貸付の完済予測
          </h2>
          <div className="flex-1 flex flex-col justify-center bg-slate-50 p-6 rounded-lg border border-slate-100">
            {totalBalance === 0 && fsLoanFunding > 0 ? (
              <div className="text-emerald-600 font-bold text-center text-xl">全額返済完了</div>
            ) : fsLoanFunding === 0 ? (
              <div className="text-slate-500 text-center text-sm">現在、この店舗へのFS貸付はありません。</div>
            ) : monthsToComplete > 0 ? (
              <div className="text-center">
                <div className="text-3xl font-bold text-slate-800 mb-2">
                  約 {Math.ceil(monthsToComplete)} か月後
                </div>
                <div className="text-lg font-medium text-slate-600 mb-6">
                  {expectedCompletionDate}
                </div>
                <div className="text-xs text-slate-500 bg-white p-3 rounded text-left border border-slate-200">
                  <p className="font-semibold mb-1">計算根拠</p>
                  <p>直近平均SV返済原資: {Math.round(avgCapacity).toLocaleString()}円/月</p>
                  <p>現在のFS貸付残高 ({totalBalance.toLocaleString()}円) ÷ 平均原資</p>
                </div>
              </div>
            ) : (
              <div className="text-sm text-slate-500 text-center">
                直近の平均SV返済原資が0円以下のため、現在の利益水準では完済時期を予測できません。
              </div>
            )}
          </div>
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        {/* 参加者一覧 */}
        <div className="card">
          <h2 className="card-header flex items-center justify-between">
            <span className="flex items-center gap-2"><Users size={18} /> FS参加者と今月の配分</span>
            <div className="flex items-center gap-4">
              <span className="text-sm font-normal text-slate-500">計 {participants.length} 名</span>
              <button 
                type="button"
                onClick={(e) => {
                  e.preventDefault();
                  e.stopPropagation();
                  setIsAddLoanModalOpen(true);
                }} 
                className="inline-flex items-center justify-center gap-1.5 px-3 py-1.5 text-sm font-medium rounded border border-slate-300 bg-white text-slate-700 hover:bg-slate-50 cursor-pointer shadow-sm pointer-events-auto"
              >
                <Plus size={16}/> 追加
              </button>
            </div>
          </h2>
          
          <div className="overflow-x-auto">
            <table className="w-full text-left text-sm whitespace-nowrap">
              <thead>
                <tr className="border-b border-slate-200 text-slate-500">
                  <th className="pb-2 font-medium">氏名</th>
                  <th className="pb-2 font-medium text-right">貸付額</th>
                  <th className="pb-2 font-medium text-right">貸付残高</th>
                  <th className="pb-2 font-medium text-right text-emerald-600 bg-emerald-50/50 px-2 rounded-t-md">配分額 (比率)</th>
                  <th className="pb-2 font-medium w-10"></th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {distribution.map((dist) => {
                  const p = participants.find(p => p.loan.id === dist.loanId);
                  if (!p) return null;
                  
                  return (
                    <tr key={dist.loanId}>
                      <td className="py-3 font-medium text-slate-900">{dist.name}</td>
                      <td className="py-3 text-right text-slate-600">{p.loan.amount.toLocaleString()}</td>
                      <td className="py-3 text-right font-medium">{dist.balance.toLocaleString()}</td>
                      <td className="py-3 text-right font-bold text-emerald-600 bg-emerald-50/50 px-2">
                        {Math.floor(dist.allocatedAmount).toLocaleString()} <span className="text-xs font-normal text-emerald-600/70">({(dist.ratio * 100).toFixed(1)}%)</span>
                      </td>
                      <td className="py-3 pl-4 text-right">
                        <button 
                          onClick={() => handleDeleteLoan(dist.loanId)}
                          className="p-1.5 text-slate-400 hover:text-red-500 hover:bg-red-50 rounded transition-colors pointer-events-auto cursor-pointer"
                          title="この貸付を削除"
                        >
                          <Trash2 size={16} />
                        </button>
                      </td>
                    </tr>
                  );
                })}
                {distribution.length === 0 && (
                  <tr>
                    <td colSpan={4} className="py-8 text-center text-slate-500">
                      FS参加者がいません。
                    </td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>
        </div>

        {/* 月次推移グラフ */}
        <div className="card flex flex-col">
          <h2 className="card-header flex justify-between items-center">
            <span>月次推移 (収益・返済原資)</span>
            <span className="text-xs font-normal text-slate-500">直近数ヶ月</span>
          </h2>
          <div className="flex-1 min-h-[200px] w-full pt-4">
            {chartData.length > 0 ? (
              <ResponsiveContainer width="100%" height="100%">
                <LineChart data={chartData} margin={{ top: 5, right: 20, left: 20, bottom: 5 }}>
                  <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#e2e8f0" />
                  <XAxis dataKey="name" axisLine={false} tickLine={false} tick={{ fontSize: 12, fill: '#64748b' }} dy={10} />
                  <YAxis yAxisId="left" axisLine={false} tickLine={false} tick={{ fontSize: 12, fill: '#64748b' }} tickFormatter={(val) => `${val / 10000}万`} />
                  <Tooltip formatter={(value: any) => `${Number(value).toLocaleString()}円`} contentStyle={{ borderRadius: '8px', border: 'none', boxShadow: '0 4px 6px -1px rgba(0, 0, 0, 0.1)' }} />
                  <Legend iconType="circle" wrapperStyle={{ paddingTop: '10px', fontSize: '12px' }} />
                  <Line yAxisId="left" type="monotone" dataKey="売上" stroke="#94a3b8" strokeWidth={1} dot={false} activeDot={{ r: 4 }} />
                  <Line yAxisId="left" type="monotone" dataKey="FS控除前利益" stroke="#3b82f6" strokeWidth={2} dot={{ r: 4 }} activeDot={{ r: 6 }} />
                  <Line yAxisId="left" type="monotone" dataKey="SV返済原資" stroke="#10b981" strokeWidth={2} dot={{ r: 4 }} activeDot={{ r: 6 }} />
                </LineChart>
              </ResponsiveContainer>
            ) : (
              <div className="flex items-center justify-center h-full text-slate-400 text-sm">月次実績データがありません</div>
            )}
          </div>
          <h2 className="card-header flex justify-between items-center mt-6 border-t border-slate-100 pt-4">
            <span>月次推移 (FS返済残高)</span>
          </h2>
          <div className="flex-1 min-h-[200px] w-full pt-4">
            {chartData.length > 0 ? (
              <ResponsiveContainer width="100%" height="100%">
                <LineChart data={chartData} margin={{ top: 5, right: 20, left: 20, bottom: 5 }}>
                  <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#e2e8f0" />
                  <XAxis dataKey="name" axisLine={false} tickLine={false} tick={{ fontSize: 12, fill: '#64748b' }} dy={10} />
                  <YAxis yAxisId="left" axisLine={false} tickLine={false} tick={{ fontSize: 12, fill: '#64748b' }} tickFormatter={(val) => `${val / 10000}万`} />
                  <Tooltip formatter={(value: any) => `${Number(value).toLocaleString()}円`} contentStyle={{ borderRadius: '8px', border: 'none', boxShadow: '0 4px 6px -1px rgba(0, 0, 0, 0.1)' }} />
                  <Legend iconType="circle" wrapperStyle={{ paddingTop: '10px', fontSize: '12px' }} />
                  <Line yAxisId="left" type="monotone" dataKey="FS貸付残高" stroke="#ef4444" strokeWidth={2} dot={{ r: 4 }} activeDot={{ r: 6 }} strokeDasharray="5 5" />
                </LineChart>
              </ResponsiveContainer>
            ) : (
              <div className="flex items-center justify-center h-full text-slate-400 text-sm">月次実績データがありません</div>
            )}
          </div>
        </div>
      </div>



      {/* 再投資支出履歴 */}
      <div className="card mb-8">
        <h2 className="card-header flex items-center justify-between">
          <span className="flex items-center gap-2"><ReceiptText size={18} /> 再投資支出履歴</span>
          <button onClick={() => setIsInvestmentModalOpen(true)} className="btn-primary flex items-center gap-2 py-1.5 px-3 text-xs">
            <Plus size={14} /> 支出を登録
          </button>
        </h2>
        
        <div className="overflow-x-auto">
          <table className="w-full text-left text-sm whitespace-nowrap">
            <thead>
              <tr className="border-b border-slate-200 text-slate-500 bg-slate-50">
                <th className="py-3 px-4 font-medium">支出日</th>
                <th className="py-3 px-4 font-medium">用途 / カテゴリ</th>
                <th className="py-3 px-4 font-medium">内容・備考</th>
                <th className="py-3 px-4 font-medium text-right">支出額</th>
                <th className="py-3 px-4 font-medium text-center">操作</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {expenditures.map((exp) => (
                <tr key={exp.id} className="hover:bg-slate-50">
                  <td className="py-3 px-4 text-slate-600">{exp.date}</td>
                  <td className="py-3 px-4">
                    <span className="px-2.5 py-0.5 rounded-full bg-slate-100 text-slate-600 text-xs font-medium border border-slate-200">
                      {exp.category}
                    </span>
                  </td>
                  <td className="py-3 px-4 text-slate-700 max-w-[300px] truncate">{exp.notes || "-"}</td>
                  <td className="py-3 px-4 text-right font-bold text-red-600">-{exp.amount.toLocaleString()}円</td>
                  <td className="py-3 px-4 text-center">
                    <button onClick={() => handleDeleteExpenditure(exp.id)} className="text-slate-400 hover:text-red-500 transition-colors p-1" title="削除">
                      <Trash2 size={16} />
                    </button>
                  </td>
                </tr>
              ))}
              {expenditures.length === 0 && (
                <tr>
                  <td colSpan={5} className="py-8 text-center text-slate-500">
                    再投資支出の記録はありません。
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </div>

      {/* 月次実績登録/編集モーダル */}
      {isModalOpen && (
        <div className="fixed inset-0 bg-slate-900/50 flex items-center justify-center z-50 p-4 overflow-y-auto">
          <div className="bg-white rounded-lg shadow-xl w-full max-w-2xl overflow-hidden my-8">
            <div className="flex justify-between items-center p-4 border-b border-slate-100 bg-slate-50">
              <h2 className="text-lg font-bold text-slate-900 flex items-center gap-2">
                <Calendar size={18} className="text-slate-500" /> {editingPerformanceId ? "月次実績を編集" : "月次実績を登録"}
              </h2>
              <button onClick={() => setIsModalOpen(false)} className="text-slate-400 hover:text-slate-600">
                <X size={20} />
              </button>
            </div>
            
            <div className="flex border-b border-slate-200 mb-6 bg-slate-50">
              <button 
                className={clsx("px-6 py-3 text-sm font-medium border-b-2 transition-colors", importMode === "manual" ? "border-blue-600 text-blue-700 bg-white" : "border-transparent text-slate-500 hover:text-slate-700")}
                onClick={() => setImportMode("manual")}
              >
                手動入力
              </button>
              {!editingPerformanceId && (
                <button 
                  className={clsx("px-6 py-3 text-sm font-medium border-b-2 transition-colors flex items-center gap-2", importMode === "csv" ? "border-blue-600 text-blue-700 bg-white" : "border-transparent text-slate-500 hover:text-slate-700")}
                  onClick={() => setImportMode("csv")}
                >
                  <Upload size={16} /> L-MARK CSVから取り込む
                </button>
              )}
            </div>
            
            <form onSubmit={handleSubmit} className="p-6 pt-0">
              {importMode === "csv" && !editingPerformanceId ? (
                <div className="mb-8">
                  <h3 className="font-semibold text-slate-700 border-b pb-2 mb-4">CSVファイルを選択</h3>
                  <input type="file" accept=".csv" onChange={handleFileUpload} className="block w-full text-sm text-slate-500 file:mr-4 file:py-2 file:px-4 file:rounded-md file:border-0 file:text-sm file:font-semibold file:bg-blue-50 file:text-blue-700 hover:file:bg-blue-100 mb-4" />
                  
                  {csvError && (
                    <div className="bg-red-50 text-red-700 p-3 rounded-md text-sm mb-4 border border-red-200 flex items-start gap-2">
                      <AlertCircle size={16} className="mt-0.5" />
                      <span>{csvError}</span>
                    </div>
                  )}

                  {isDuplicateWarning && (
                    <div className="bg-amber-50 text-amber-800 p-3 rounded-md text-sm mb-4 border border-amber-200 flex items-start gap-2">
                      <AlertCircle size={16} className="mt-0.5 flex-shrink-0" />
                      <div>
                        <strong>{yearMonth}の既存実績があります。</strong><br/>
                        このまま登録すると既存データが上書きされます。よろしいですか？
                      </div>
                    </div>
                  )}

                  {csvPreview && (
                    <div className="bg-slate-50 p-4 rounded-md border border-slate-200 text-sm">
                      <h4 className="font-bold text-slate-800 mb-3 flex items-center gap-2">
                        <CheckCircle2 size={16} className="text-emerald-500"/> 読込プレビュー
                      </h4>
                      {parsedCsvData.length > 1 && (
                        <div className="mb-4 grid grid-cols-2 gap-4">
                          <div>
                            <label className="block text-xs font-medium text-slate-700 mb-1">対象年を指定</label>
                            <input type="number" value={selectedCsvYear} onChange={handleCsvYearChange} className="w-full px-2 py-1 border border-slate-300 rounded-md focus:outline-none focus:ring-1 focus:ring-blue-500" />
                          </div>
                          <div>
                            <label className="block text-xs font-medium text-slate-700 mb-1">CSV内の月を選択</label>
                            <select value={selectedCsvMonth} onChange={handleCsvMonthChange} className="w-full px-2 py-1 border border-slate-300 rounded-md focus:outline-none focus:ring-1 focus:ring-blue-500">
                              {parsedCsvData.map(r => (
                                <option key={r.yearMonth} value={r.yearMonth}>{r.yearMonth}</option>
                              ))}
                            </select>
                          </div>
                        </div>
                      )}
                      <div className="grid grid-cols-2 gap-x-4 gap-y-2">
                        <div className="text-slate-500">店舗名</div><div className="font-medium">{csvPreview.storeName}</div>
                        <div className="text-slate-500">正規化年月</div><div className="font-bold text-blue-700">{yearMonth} <span className="text-xs text-slate-400 font-normal">(元の値: {csvPreview.yearMonth})</span></div>
                        <div className="text-slate-500">売上</div><div>{csvPreview.sales.toLocaleString()}円</div>
                        <div className="text-slate-500">営業利益</div><div className={csvPreview.profit < 0 ? "text-red-500" : ""}>{csvPreview.profit.toLocaleString()}円</div>
                      </div>
                      
                      <div className="mt-4 pt-3 border-t border-slate-200">
                        <div className="text-xs font-semibold text-slate-500 mb-2">主要経費</div>
                        <div className="grid grid-cols-2 gap-x-4 gap-y-1 text-xs text-slate-600">
                          <div className="flex justify-between"><span>ロイヤリティ:</span> <span>{(csvPreview.expenses.royalty||0).toLocaleString()}円</span></div>
                          <div className="flex justify-between"><span>人件費:</span> <span>{(csvPreview.expenses.personnel||0).toLocaleString()}円</span></div>
                          <div className="flex justify-between"><span>仕入れ:</span> <span>{(csvPreview.expenses.purchases||0).toLocaleString()}円</span></div>
                          <div className="flex justify-between"><span>家賃:</span> <span>{(csvPreview.expenses.rent||0).toLocaleString()}円</span></div>
                        </div>
                      </div>
                    </div>
                  )}
                </div>
              ) : null}

              <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                <div className="space-y-4">
                  <h3 className="font-semibold text-slate-700 border-b pb-2">{importMode === "csv" ? "読み込まれたデータ" : "実績入力"}</h3>
                  <div>
                    <label className="block text-sm font-medium text-slate-700 mb-1">対象年月 <span className="text-red-500">*</span></label>
                    <input type="month" value={yearMonth} onChange={(e) => setYearMonth(e.target.value)} required readOnly={importMode === "csv" && !!csvPreview}
                      className={clsx("w-full px-3 py-2 border border-slate-300 rounded-md focus:outline-none focus:ring-2 focus:ring-blue-500", importMode === "csv" && !!csvPreview && "bg-slate-100 text-slate-500")} />
                  </div>
                  <div>
                    <label className="block text-sm font-medium text-slate-700 mb-1">売上</label>
                    <input type="number" value={sales} onChange={(e) => setSales(e.target.value)} readOnly={importMode === "csv" && !!csvPreview}
                      className={clsx("w-full px-3 py-2 border border-slate-300 rounded-md focus:outline-none focus:ring-2 focus:ring-blue-500", importMode === "csv" && !!csvPreview && "bg-slate-100 text-slate-500")} />
                  </div>
                  <div>
                    <label className="block text-sm font-medium text-slate-700 mb-1">FS業務報酬控除前利益 <span className="text-red-500">*</span></label>
                    <input type="number" value={profitBeforeFsFee} onChange={(e) => setProfitBeforeFsFee(e.target.value)} required readOnly={importMode === "csv" && !!csvPreview}
                      className={clsx("w-full px-3 py-2 border border-slate-300 rounded-md focus:outline-none focus:ring-2 focus:ring-blue-500", importMode === "csv" && !!csvPreview && "bg-slate-100 text-slate-500")} />
                  </div>
                  <div className="grid grid-cols-2 gap-4">
                    <div>
                      <label className="block text-sm font-medium text-slate-700 mb-1">元金返済額</label>
                      <input type="number" value={principalRepayment} onChange={(e) => setPrincipalRepayment(e.target.value)}
                        className="w-full px-3 py-2 border border-slate-300 rounded-md focus:outline-none focus:ring-2 focus:ring-blue-500" />
                    </div>
                    <div>
                      <label className="block text-sm font-medium text-slate-700 mb-1">支払利息</label>
                      <input type="number" value={interestPayment} onChange={(e) => setInterestPayment(e.target.value)}
                        className="w-full px-3 py-2 border border-slate-300 rounded-md focus:outline-none focus:ring-2 focus:ring-blue-500" />
                    </div>
                  </div>
                  <div>
                    <label className="block text-sm font-medium text-slate-700 mb-1">備考</label>
                    <textarea value={notes} onChange={(e) => setNotes(e.target.value)} rows={2}
                      className="w-full px-3 py-2 border border-slate-300 rounded-md focus:outline-none focus:ring-2 focus:ring-blue-500" />
                  </div>
                </div>

                <div className="space-y-4">
                  <h3 className="font-semibold text-slate-700 border-b pb-2">自動計算プレビュー</h3>
                  <div className="bg-slate-50 p-4 rounded-md border border-slate-200 text-sm space-y-2">
                    <div className="flex justify-between text-slate-600">
                      <span>FS業務報酬控除前利益 (入力値)</span>
                      <span className={profitInput < 0 ? "text-red-500" : ""}>{profitInput.toLocaleString()}円</span>
                    </div>
                    <div className="flex justify-between text-slate-500 text-xs border-b border-slate-100 pb-1 mb-1">
                      <span>FS業務報酬（予定）</span>
                      <span>{previewFsFeePreliminary.toLocaleString()}円</span>
                    </div>
                    <div className="flex justify-between text-red-600/80">
                      <span>− 税金準備 ({(store.taxReserveRate * 100).toFixed(0)}%)</span>
                      <span>{previewTax.toLocaleString()}円</span>
                    </div>
                    <div className="flex justify-between text-red-600/80">
                      <span>− 銀行返済 (元金 + 利息)</span>
                      <span>{previewBankRep.toLocaleString()}円</span>
                    </div>
                    <div className="flex justify-between text-red-600/80">
                      <span>− 予備金積立 ({(store.reserveFundRate * 100).toFixed(0)}%)</span>
                      <span>{previewReserveFund.toLocaleString()}円</span>
                    </div>
                    
                    <div className="flex justify-between text-red-600/80 border-t border-slate-100 mt-1 pt-1">
                      <span>− FS業務報酬（実支給）</span>
                      <span>{previewActualFsFee.toLocaleString()}円</span>
                    </div>
                    {previewFsFeeReduction > 0 && (
                      <div className="flex justify-between text-amber-600 pl-4 text-xs">
                        <span>↳ 資金不足補填充当分</span>
                        <span>▲ {previewFsFeeReduction.toLocaleString()}円</span>
                      </div>
                    )}
                    
                    {previewCashDeficit > 0 && (
                      <div className="flex justify-between text-red-600 font-medium text-xs mt-1">
                        <span>最終資金不足</span>
                        <span>{previewCashDeficit.toLocaleString()}円</span>
                      </div>
                    )}
                    
                    <div className="border-t border-slate-200 pt-2 mt-2 flex justify-between font-bold text-emerald-600 text-base">
                      <span>SV返済原資</span>
                      <span>{previewRepCap.toLocaleString()}円</span>
                    </div>
                  </div>
                  <p className="text-xs text-slate-500 leading-relaxed mt-2">
                    ※FS業務報酬控除前利益を入力すると自動計算されます。<br/>
                    ※赤字の場合は0円として計算され、SV返済原資もマイナスの場合は0円になります。
                  </p>
                </div>
              </div>
              
              <div className="mt-8 pt-4 border-t border-slate-100 flex justify-end gap-3">
                <button type="button" onClick={() => setIsModalOpen(false)}
                  className="px-4 py-2 text-slate-600 font-medium hover:bg-slate-100 rounded-md transition-colors">
                  キャンセル
                </button>
                <button type="submit" disabled={!profitBeforeFsFee}
                  className="px-6 py-2 bg-blue-600 text-white font-medium rounded-md hover:bg-blue-700 transition-colors shadow-sm disabled:opacity-50 disabled:cursor-not-allowed">
                  {editingPerformanceId ? "変更を保存" : "実績を登録"}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* 返済実行確認モーダル */}
      {isConfirmOpen && (
        <div className="fixed inset-0 bg-slate-900/50 flex items-center justify-center z-50 p-4 overflow-y-auto">
          <div className="bg-white rounded-lg shadow-xl w-full max-w-2xl overflow-hidden my-8">
            <div className="flex justify-between items-center p-4 border-b border-slate-100 bg-slate-50">
              <h2 className="text-lg font-bold text-slate-900 flex items-center gap-2">
                <CheckCircle2 size={18} className="text-emerald-600" /> 月次返済の実行確認
              </h2>
              <button onClick={() => setIsConfirmOpen(false)} className="text-slate-400 hover:text-slate-600">
                <X size={20} />
              </button>
            </div>
            
            <div className="p-6">
              <p className="text-sm text-slate-600 mb-6">
                以下の内容でシステム上の返済実績を確定します。（※実際の銀行送金処理は行われません）
              </p>

              <div className="bg-slate-50 border border-slate-200 rounded-lg p-5 mb-6">
                <div className="flex justify-between items-center border-b border-slate-200 pb-3 mb-3">
                  <span className="text-slate-500 font-medium">対象年月</span>
                  <span className="text-lg font-bold">{latestPerformance?.yearMonth}</span>
                </div>
                <div className="flex justify-between items-center border-b border-slate-200 pb-3 mb-3">
                  <span className="text-slate-500 font-medium">SV返済原資 (残額)</span>
                  <div className="text-right">
                    <span className="text-lg font-bold">{(latestPerformance?.remainingRepaymentCapacity || 0).toLocaleString()}円</span>
                    {latestPerformance?.cashDeficit && latestPerformance.cashDeficit > 0 ? (
                      <div className="text-sm font-bold text-red-600 flex items-center justify-end gap-1 mt-1">
                        <AlertCircle size={14}/> 資金不足: {latestPerformance.cashDeficit.toLocaleString()}円
                      </div>
                    ) : null}
                  </div>
                </div>
                <div className="flex justify-between items-center text-emerald-700">
                  <span className="font-bold">今回返済実行額</span>
                  <span className="text-2xl font-bold">{executionAmountPreview.toLocaleString()}円</span>
                </div>
              </div>

              <h3 className="font-bold text-slate-800 mb-3 flex items-center gap-2"><Users size={16}/>各FS参加者への返済額</h3>
              <div className="overflow-x-auto border border-slate-200 rounded-lg mb-6">
                <table className="w-full text-sm text-left">
                  <thead className="bg-slate-50 text-slate-500 border-b border-slate-200">
                    <tr>
                      <th className="py-2 px-4 font-medium">氏名</th>
                      <th className="py-2 px-4 font-medium text-right">実行前貸付残高</th>
                      <th className="py-2 px-4 font-medium text-right text-emerald-600">返済実行額</th>
                      <th className="py-2 px-4 font-medium text-right">実行後貸付残高</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {previewDistributions.map(dist => (
                      <tr key={dist.participantId}>
                        <td className="py-2 px-4 font-medium">{dist.name}</td>
                        <td className="py-2 px-4 text-right text-slate-500">{dist.balance.toLocaleString()}</td>
                        <td className="py-2 px-4 text-right font-bold text-emerald-600">{dist.finalAmount.toLocaleString()}</td>
                        <td className="py-2 px-4 text-right font-medium">{(dist.balance - dist.finalAmount).toLocaleString()}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>

              <div className="mt-8 flex justify-end gap-3">
                <button type="button" onClick={() => setIsConfirmOpen(false)}
                  className="px-4 py-2 text-slate-600 font-medium hover:bg-slate-100 rounded-md transition-colors">
                  キャンセル
                </button>
                <button type="button" onClick={handleExecuteRepayment}
                  className="px-6 py-2 bg-emerald-600 text-white font-medium rounded-md hover:bg-emerald-700 transition-colors shadow-sm">
                  この内容で返済実績を確定する
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* 店舗編集モーダル */}
      {isStoreEditModalOpen && (
        <div className="fixed inset-0 bg-slate-900/50 flex items-center justify-center z-50 p-4 overflow-y-auto">
          <div className="bg-white rounded-lg shadow-xl w-full max-w-3xl overflow-hidden my-8">
            <div className="flex justify-between items-center p-4 border-b border-slate-100 bg-slate-50">
              <h2 className="text-lg font-bold text-slate-900 flex items-center gap-2">
                <Settings size={18} className="text-slate-500" /> 店舗情報を編集
              </h2>
              <button onClick={() => setIsStoreEditModalOpen(false)} className="text-slate-400 hover:text-slate-600">
                <X size={20} />
              </button>
            </div>
            
            <form onSubmit={handleStoreEditSubmit} className="p-6">
              <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                <div className="space-y-4">
                  <h3 className="font-semibold text-slate-700 border-b pb-2">基本情報</h3>
                  <div>
                    <label className="block text-sm font-medium text-slate-700 mb-1">店舗名</label>
                    <input type="text" value={storeEditData.name} onChange={(e) => setStoreEditData({...storeEditData, name: e.target.value})} required
                      className="w-full px-3 py-2 border border-slate-300 rounded-md focus:outline-none focus:ring-2 focus:ring-blue-500" />
                  </div>
                  <div>
                    <label className="block text-sm font-medium text-slate-700 mb-1">ステータス</label>
                    <select value={storeEditData.operationStatus} onChange={(e) => setStoreEditData({...storeEditData, operationStatus: e.target.value})}
                      className="w-full px-3 py-2 border border-slate-300 rounded-md focus:outline-none focus:ring-2 focus:ring-blue-500 bg-white">
                      <option value="出店準備中">出店準備中</option>
                      <option value="営業中">営業中</option>
                      <option value="撤退">撤退</option>
                    </select>
                  </div>
                  <h3 className="font-semibold text-slate-700 border-b pb-2 pt-4">料率設定 (以後の月次実績に反映)</h3>
                  <div className="grid grid-cols-3 gap-2">
                    <div>
                      <label className="block text-xs font-medium text-slate-700 mb-1">FS業務報酬 (%)</label>
                      <input type="number" value={storeEditData.fsFeeRate} onChange={(e) => setStoreEditData({...storeEditData, fsFeeRate: Number(e.target.value)})}
                        className="w-full px-3 py-2 border border-slate-300 rounded-md focus:outline-none focus:ring-2 focus:ring-blue-500" />
                    </div>
                    <div>
                      <label className="block text-xs font-medium text-slate-700 mb-1">税金準備 (%)</label>
                      <input type="number" value={storeEditData.taxReserveRate} onChange={(e) => setStoreEditData({...storeEditData, taxReserveRate: Number(e.target.value)})}
                        className="w-full px-3 py-2 border border-slate-300 rounded-md focus:outline-none focus:ring-2 focus:ring-blue-500" />
                    </div>
                    <div>
                      <label className="block text-xs font-medium text-slate-700 mb-1">予備金積立 (%)</label>
                      <input type="number" value={storeEditData.reserveFundRate} onChange={(e) => setStoreEditData({...storeEditData, reserveFundRate: Number(e.target.value)})}
                        className="w-full px-3 py-2 border border-slate-300 rounded-md focus:outline-none focus:ring-2 focus:ring-blue-500" />
                    </div>
                  </div>
                </div>

                <div className="space-y-4">
                  <h3 className="font-semibold text-slate-700 border-b pb-2">銀行融資設定</h3>
                  
                  {/* 銀行融資チェック */}
                  <div className="bg-slate-50 p-3 rounded-md border border-slate-200 text-sm mb-4">
                    <div className="flex justify-between items-center">
                      <span className="text-slate-600 font-medium">返済総額チェック</span>
                      {(storeEditData.monthlyBankRepayment > 0 && storeEditData.bankRepaymentTermMonths > 0 && storeEditData.bankLoanAmount > 0) ? (
                        (storeEditData.monthlyBankRepayment * storeEditData.bankRepaymentTermMonths) >= storeEditData.bankLoanAmount ? (
                          <span className="text-emerald-600 font-bold flex items-center gap-1"><CheckCircle2 size={14}/>OK</span>
                        ) : (
                          <span className="text-red-500 font-medium">警告: 単純返済総額が借入額を下回っています</span>
                        )
                      ) : (
                        <span className="text-slate-400">未入力</span>
                      )}
                    </div>
                  </div>

                  <div>
                    <label className="block text-sm font-medium text-slate-700 mb-1">借入額</label>
                    <input type="number" value={storeEditData.bankLoanAmount} onChange={(e) => setStoreEditData({...storeEditData, bankLoanAmount: Number(e.target.value)})}
                      className="w-full px-3 py-2 border border-slate-300 rounded-md focus:outline-none focus:ring-2 focus:ring-blue-500" />
                  </div>
                  <div className="grid grid-cols-2 gap-4">
                    <div>
                      <label className="block text-sm font-medium text-slate-700 mb-1">毎月の予定返済額</label>
                      <input type="number" value={storeEditData.monthlyBankRepayment} onChange={(e) => setStoreEditData({...storeEditData, monthlyBankRepayment: Number(e.target.value)})}
                        className="w-full px-3 py-2 border border-slate-300 rounded-md focus:outline-none focus:ring-2 focus:ring-blue-500" />
                    </div>
                    <div>
                      <label className="block text-sm font-medium text-slate-700 mb-1">返済期間 (月数)</label>
                      <input type="number" value={storeEditData.bankRepaymentTermMonths} onChange={(e) => setStoreEditData({...storeEditData, bankRepaymentTermMonths: Number(e.target.value)})}
                        className="w-full px-3 py-2 border border-slate-300 rounded-md focus:outline-none focus:ring-2 focus:ring-blue-500" />
                    </div>
                  </div>
                  <div>
                    <label className="block text-sm font-medium text-slate-700 mb-1">融資備考</label>
                    <textarea value={storeEditData.bankLoanNotes} onChange={(e) => setStoreEditData({...storeEditData, bankLoanNotes: e.target.value})} rows={2}
                      className="w-full px-3 py-2 border border-slate-300 rounded-md focus:outline-none focus:ring-2 focus:ring-blue-500" />
                  </div>
                </div>
              </div>
              
              <div className="mt-8 pt-4 border-t border-slate-100 flex justify-end gap-3">
                <button type="button" onClick={() => setIsStoreEditModalOpen(false)}
                  className="px-4 py-2 text-slate-600 font-medium hover:bg-slate-100 rounded-md transition-colors">
                  キャンセル
                </button>
                <button type="submit"
                  className="px-6 py-2 bg-blue-600 text-white font-medium rounded-md hover:bg-blue-700 transition-colors shadow-sm">
                  変更を保存
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* 再投資支出登録モーダル */}
      {isInvestmentModalOpen && (
        <div className="fixed inset-0 bg-slate-900/50 flex items-center justify-center z-50 p-4 overflow-y-auto">
          <div className="bg-white rounded-lg shadow-xl w-full max-w-md overflow-hidden my-8">
            <div className="flex justify-between items-center p-4 border-b border-slate-100 bg-slate-50">
              <h2 className="text-lg font-bold text-slate-900 flex items-center gap-2">
                <ReceiptText size={18} className="text-slate-500" /> 再投資支出を登録
              </h2>
              <button onClick={() => setIsInvestmentModalOpen(false)} className="text-slate-400 hover:text-slate-600">
                <X size={20} />
              </button>
            </div>
            
            <form onSubmit={handleAddInvestmentExpenditure} className="p-6 space-y-4">
              <div className="bg-emerald-50 border border-emerald-100 rounded-lg p-4 mb-4 flex justify-between items-center">
                <span className="text-emerald-800 font-medium text-sm">現在可能残高</span>
                <span className="text-xl font-bold text-emerald-700">{investmentSummary.balance.toLocaleString()}円</span>
              </div>

              <div>
                <label className="block text-sm font-medium text-slate-700 mb-1">支出日 <span className="text-red-500">*</span></label>
                <input type="date" value={invDate} onChange={(e) => setInvDate(e.target.value)} required
                  className="w-full px-3 py-2 border border-slate-300 rounded-md focus:outline-none focus:ring-2 focus:ring-emerald-500" />
              </div>
              <div>
                <label className="block text-sm font-medium text-slate-700 mb-1">用途カテゴリ <span className="text-red-500">*</span></label>
                <select value={invCategory} onChange={(e) => setInvCategory(e.target.value)} required
                  className="w-full px-3 py-2 border border-slate-300 rounded-md focus:outline-none focus:ring-2 focus:ring-emerald-500 bg-white">
                  <option value="採用投資">採用投資</option>
                  <option value="広告投資">広告投資</option>
                  <option value="設備投資">設備投資</option>
                  <option value="内装改善">内装改善</option>
                  <option value="教育投資">教育投資</option>
                  <option value="その他">その他</option>
                </select>
              </div>
              <div>
                <label className="block text-sm font-medium text-slate-700 mb-1">支出金額 <span className="text-red-500">*</span></label>
                <div className="relative">
                  <input type="number" value={invAmount} onChange={(e) => setInvAmount(e.target.value)} required
                    className="w-full px-3 py-2 pr-8 border border-slate-300 rounded-md focus:outline-none focus:ring-2 focus:ring-emerald-500" 
                    placeholder="0" />
                  <span className="absolute right-3 top-2.5 text-slate-400">円</span>
                </div>
                {parseInt(invAmount) > investmentSummary.balance && (
                  <p className="text-red-500 text-xs mt-1">支出額が可能残高を超えています</p>
                )}
              </div>
              <div>
                <label className="block text-sm font-medium text-slate-700 mb-1">内容・備考</label>
                <textarea value={invNotes} onChange={(e) => setInvNotes(e.target.value)} rows={3}
                  className="w-full px-3 py-2 border border-slate-300 rounded-md focus:outline-none focus:ring-2 focus:ring-emerald-500" 
                  placeholder="具体的な用途を入力してください..." />
              </div>
              
              <div className="mt-8 pt-4 border-t border-slate-100 flex justify-end gap-3">
                <button type="button" onClick={() => setIsInvestmentModalOpen(false)}
                  className="px-4 py-2 text-slate-600 font-medium hover:bg-slate-100 rounded-md transition-colors">
                  キャンセル
                </button>
                <button type="submit" disabled={!invAmount || parseInt(invAmount) > investmentSummary.balance}
                  className="px-6 py-2 bg-emerald-600 text-white font-medium rounded-md hover:bg-emerald-700 transition-colors shadow-sm disabled:opacity-50 disabled:cursor-not-allowed">
                  支出を登録
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Add Loan Modal */}
      {isAddLoanModalOpen && (
        <div className="fixed inset-0 bg-slate-900/50 backdrop-blur-sm flex items-center justify-center p-4 z-[100]">
          <div className="bg-white rounded-xl shadow-xl w-full max-w-md overflow-hidden flex flex-col max-h-[90vh]">
            <div className="px-6 py-4 border-b border-slate-100 flex justify-between items-center">
              <h3 className="font-bold text-slate-800 flex items-center gap-2">
                <Users size={18} className="text-slate-500" />
                FS参加者(貸付)を追加
              </h3>
              <button onClick={() => setIsAddLoanModalOpen(false)} className="text-slate-400 hover:text-slate-600">
                <X size={20} />
              </button>
            </div>
            
            <form onSubmit={handleAddLoan} className="p-6 overflow-y-auto">
              <div className="space-y-4">
                <div>
                  <label className="block text-sm font-medium text-slate-700 mb-1">参加者を選択</label>
                  <select 
                    required 
                    className="input-field w-full px-3 py-2 border border-slate-300 rounded-md focus:outline-none focus:ring-2 focus:ring-emerald-500"
                    value={newLoanParticipantId}
                    onChange={(e) => setNewLoanParticipantId(e.target.value)}
                  >
                    <option value="">選択してください...</option>
                    {allParticipants.map(p => (
                      <option key={p.id} value={p.id}>{p.name} ({p.department} / {p.role})</option>
                    ))}
                  </select>
                  {allParticipants.length === 0 && (
                    <p className="text-xs text-amber-600 mt-1">※先に左メニューの「参加者管理」から参加者を登録してください</p>
                  )}
                </div>
                
                <div>
                  <label className="block text-sm font-medium text-slate-700 mb-1">貸付額 (円)</label>
                  <input 
                    type="number" 
                    required 
                    min="1"
                    className="input-field w-full font-mono text-right px-3 py-2 border border-slate-300 rounded-md focus:outline-none focus:ring-2 focus:ring-emerald-500"
                    value={newLoanAmount}
                    onChange={(e) => setNewLoanAmount(e.target.value)}
                  />
                </div>
                
                <div>
                  <label className="block text-sm font-medium text-slate-700 mb-1">貸付日</label>
                  <input 
                    type="date" 
                    required 
                    className="input-field w-full px-3 py-2 border border-slate-300 rounded-md focus:outline-none focus:ring-2 focus:ring-emerald-500"
                    value={newLoanDate}
                    onChange={(e) => setNewLoanDate(e.target.value)}
                  />
                </div>
              </div>
              
              <div className="mt-8 flex justify-end gap-3 pt-4 border-t border-slate-100">
                <button type="button" onClick={() => setIsAddLoanModalOpen(false)} className="px-4 py-2 text-slate-600 font-medium hover:bg-slate-100 rounded-md transition-colors">
                  キャンセル
                </button>
                <button type="submit" className="px-6 py-2 bg-emerald-600 text-white font-medium rounded-md hover:bg-emerald-700 transition-colors shadow-sm disabled:opacity-50 disabled:cursor-not-allowed" disabled={!newLoanParticipantId || !newLoanAmount}>
                  登録する
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* 危険な操作エリア */}
      <div className="mt-12 pt-8 border-t border-red-200">
        <h3 className="text-red-600 font-bold mb-4">危険な操作</h3>
        <div className="bg-red-50 border border-red-200 rounded-lg p-6 flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4">
          <div>
            <h4 className="font-bold text-red-900">この店舗を削除する</h4>
            <p className="text-sm text-red-700 mt-1">
              店舗情報、月次実績、支出履歴などの店舗データが完全に削除されます。<br />
              貸付や月次実績データが存在する場合は、この操作を実行できません。
            </p>
          </div>
          <button 
            onClick={handleDeleteStore}
            className="shrink-0 px-4 py-2 bg-white border border-red-200 text-red-600 hover:bg-red-50 hover:border-red-300 font-medium rounded-md transition-colors"
          >
            店舗を削除
          </button>
        </div>
      </div>

    </div>
  );
}
