"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { getDashboardData, addStore, deleteStore } from "@/lib/api";
import { Store as StoreIcon, CheckCircle2, AlertCircle, Plus, X, Trash2 } from "lucide-react";
import clsx from "clsx";

type StoreSummary = Awaited<ReturnType<typeof getDashboardData>>["storeSummaries"][0];

export default function StoresPage() {
  const [stores, setStores] = useState<StoreSummary[] | null>(null);
  const [loading, setLoading] = useState(true);
  const [isModalOpen, setIsModalOpen] = useState(false);

  // Form states
  const [name, setName] = useState("");
  const [openedAt, setOpenedAt] = useState(new Date().toISOString().split("T")[0]);
  const [totalFundingRequired, setTotalFundingRequired] = useState("");
  const [headOfficeFunding, setHeadOfficeFunding] = useState("");
  const [plannedFsFunding, setPlannedFsFunding] = useState("");
  const [targetUnits, setTargetUnits] = useState("");
  const [amountPerUnit, setAmountPerUnit] = useState("");
  const [operationStatus, setOperationStatus] = useState("出店準備中");
  const [bankLoanAmount, setBankLoanAmount] = useState("");
  const [annualInterestRate, setAnnualInterestRate] = useState("");
  const [bankLoanDate, setBankLoanDate] = useState("");
  const [bankRepaymentStartDate, setBankRepaymentStartDate] = useState("");
  const [bankRepaymentTermMonths, setBankRepaymentTermMonths] = useState("");
  const [monthlyBankRepayment, setMonthlyBankRepayment] = useState("");
  const [bankLoanNotes, setBankLoanNotes] = useState("");
  const [notes, setNotes] = useState("");

  const loadData = () => {
    setLoading(true);
    getDashboardData().then((res) => {
      setStores(res.storeSummaries);
      setLoading(false);
    });
  };

  useEffect(() => {
    loadData();
  }, []);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!name) return;

    await addStore({
      name,
      openedAt,
      totalFundingRequired: parseInt(totalFundingRequired) || 0,
      headOfficeFunding: parseInt(headOfficeFunding) || 0,
      plannedFsFunding: parseInt(plannedFsFunding) || 0,
      targetUnits: parseInt(targetUnits) || 0,
      amountPerUnit: parseInt(amountPerUnit) || 0,
      operationStatus,
      bankLoanAmount: parseInt(bankLoanAmount) || 0,
      annualInterestRate: parseFloat(annualInterestRate) || 0,
      bankLoanDate,
      bankRepaymentStartDate,
      bankRepaymentTermMonths: parseInt(bankRepaymentTermMonths) || 0,
      monthlyBankRepayment: parseInt(monthlyBankRepayment) || 0,
      bankLoanNotes,
      notes
    });

    setIsModalOpen(false);
    setName(""); setTotalFundingRequired(""); setHeadOfficeFunding(""); 
    setPlannedFsFunding(""); setTargetUnits(""); setAmountPerUnit(""); 
    setBankLoanAmount(""); setAnnualInterestRate(""); setBankLoanDate(""); setBankRepaymentStartDate("");
    setBankRepaymentTermMonths(""); setMonthlyBankRepayment(""); setBankLoanNotes("");
    setNotes("");
    loadData();
  };



  if (loading) return <div className="flex justify-center items-center h-64">Loading...</div>;

  return (
    <div>
      <div className="flex justify-between items-center mb-8">
        <h1 className="text-2xl font-bold flex items-center gap-2 text-slate-900">
          <StoreIcon className="text-slate-500" />
          店舗管理
        </h1>
        <button 
          onClick={() => setIsModalOpen(true)}
          className="btn-primary flex items-center gap-2"
        >
          <Plus size={16} /> 店舗を追加
        </button>
      </div>

      <div className="card p-0 overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse whitespace-nowrap">
            <thead>
              <tr className="bg-slate-50 border-b border-slate-200">
                <th className="p-4 font-semibold text-sm text-slate-600">店舗</th>
                <th className="p-4 font-semibold text-sm text-slate-600 text-center">参加人数</th>
                <th className="p-4 font-semibold text-sm text-slate-600 text-right">総出店資金</th>
                <th className="p-4 font-semibold text-sm text-slate-600 text-right">FS貸付残高</th>
                <th className="p-4 font-semibold text-sm text-slate-600 text-right">当月SV返済原資</th>
                <th className="p-4 font-semibold text-sm text-slate-600 text-center">返済ステータス</th>
                <th className="p-4 font-semibold text-sm text-slate-600">操作</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {stores?.map((summary) => (
                <tr key={summary.store.id} className="hover:bg-slate-50/50 transition-colors">
                  <td className="p-4">
                    <div className="font-medium text-slate-900">{summary.store.name}</div>
                    <div className="text-xs text-slate-500 mt-0.5">{summary.store.operationStatus} / {summary.store.repaymentStatus}</div>
                  </td>
                  <td className="p-4 text-center">{summary.participantCount}名</td>
                  <td className="p-4 text-right text-slate-600">{(summary.store.totalFundingRequired || 0).toLocaleString()}円</td>
                  <td className="p-4 text-right font-medium">{summary.totalBalance.toLocaleString()}円</td>
                  <td className="p-4 text-right">
                    <div className={clsx(
                      "font-medium",
                      (summary.targetPerformance?.remainingRepaymentCapacity || 0) > 0 ? "text-emerald-600" : "text-slate-500"
                    )}>
                      {(summary.targetPerformance?.remainingRepaymentCapacity || 0) > 0 ? "+" : ""}
                      {(summary.targetPerformance?.remainingRepaymentCapacity || 0).toLocaleString()}円
                    </div>
                  </td>
                  <td className="p-4 text-center">
                    {(summary.targetPerformance?.remainingRepaymentCapacity || 0) > 0 && summary.totalBalance > 0 ? (
                      <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-xs font-medium bg-emerald-100 text-emerald-700">
                        <CheckCircle2 size={14} />
                        返済可能
                      </span>
                    ) : (
                      <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-xs font-medium bg-slate-100 text-slate-600">
                        <AlertCircle size={14} />
                        不可
                      </span>
                    )}
                  </td>
                  <td className="p-4 flex gap-3 items-center">
                    <Link href={`/stores/${summary.store.id}`} className="text-sm text-blue-600 hover:underline font-medium">
                      管理画面
                    </Link>
                  </td>
                </tr>
              ))}
              
              {(!stores || stores.length === 0) && (
                <tr>
                  <td colSpan={7} className="p-8 text-center text-slate-500">
                    店舗データがありません。
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </div>

      {/* 店舗追加モーダル */}
      {isModalOpen && (
        <div className="fixed inset-0 bg-slate-900/50 flex items-center justify-center z-50 p-4 overflow-y-auto">
          <div className="bg-white rounded-lg shadow-xl w-full max-w-2xl overflow-hidden my-8">
            <div className="flex justify-between items-center p-4 border-b border-slate-100 bg-slate-50">
              <h2 className="text-lg font-bold text-slate-900">新規店舗を登録</h2>
              <button onClick={() => setIsModalOpen(false)} className="text-slate-400 hover:text-slate-600">
                <X size={20} />
              </button>
            </div>
            
            <form onSubmit={handleSubmit} className="p-6">
              <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                <div className="space-y-4">
                  <h3 className="font-semibold text-slate-700 border-b pb-2">基本情報</h3>
                  <div>
                    <label className="block text-sm font-medium text-slate-700 mb-1">店舗名 <span className="text-red-500">*</span></label>
                    <input type="text" value={name} onChange={(e) => setName(e.target.value)} required
                      className="w-full px-3 py-2 border border-slate-300 rounded-md focus:outline-none focus:ring-2 focus:ring-blue-500" />
                  </div>
                  <div>
                    <label className="block text-sm font-medium text-slate-700 mb-1">開業(予定)日 <span className="text-red-500">*</span></label>
                    <input type="date" value={openedAt} onChange={(e) => setOpenedAt(e.target.value)} required
                      className="w-full px-3 py-2 border border-slate-300 rounded-md focus:outline-none focus:ring-2 focus:ring-blue-500" />
                  </div>
                  <div>
                    <label className="block text-sm font-medium text-slate-700 mb-1">ステータス</label>
                    <select value={operationStatus} onChange={(e) => setOperationStatus(e.target.value)}
                      className="w-full px-3 py-2 border border-slate-300 rounded-md focus:outline-none focus:ring-2 focus:ring-blue-500 bg-white">
                      <option value="出店準備中">出店準備中</option>
                      <option value="営業中">営業中</option>
                      <option value="撤退">撤退</option>
                    </select>
                  </div>
                  <div>
                    <label className="block text-sm font-medium text-slate-700 mb-1">備考</label>
                    <textarea value={notes} onChange={(e) => setNotes(e.target.value)} rows={2}
                      className="w-full px-3 py-2 border border-slate-300 rounded-md focus:outline-none focus:ring-2 focus:ring-blue-500" />
                  </div>
                </div>

                <div className="space-y-4">
                  <h3 className="font-semibold text-slate-700 border-b pb-2">資金構成 (予定)</h3>
                  
                  {/* 資金構成チェック */}
                  <div className="bg-slate-50 p-3 rounded-md border border-slate-200 text-sm mb-4 space-y-2">
                    <div className="flex justify-between items-center">
                      <span className="text-slate-600 font-medium">総出店資金チェック</span>
                      {(totalFundingRequired !== "" && headOfficeFunding !== "" && plannedFsFunding !== "") ? (
                        (parseInt(totalFundingRequired) === parseInt(headOfficeFunding) + parseInt(plannedFsFunding)) ? (
                          <span className="text-emerald-600 font-bold flex items-center gap-1"><CheckCircle2 size={14}/>一致しています</span>
                        ) : (
                          <span className="text-red-500 font-medium">不一致 (本部 + FS予定額)</span>
                        )
                      ) : (
                        <span className="text-slate-400">未入力</span>
                      )}
                    </div>
                    <div className="flex justify-between items-center border-t border-slate-200 pt-2">
                      <span className="text-slate-600 font-medium">FS募集額チェック</span>
                      {(plannedFsFunding !== "" && targetUnits !== "" && amountPerUnit !== "") ? (
                        (parseInt(plannedFsFunding) === parseInt(targetUnits) * parseInt(amountPerUnit)) ? (
                          <span className="text-emerald-600 font-bold flex items-center gap-1"><CheckCircle2 size={14}/>一致しています</span>
                        ) : (
                          <span className="text-red-500 font-medium">不一致 (口数 × 単価)</span>
                        )
                      ) : (
                        <span className="text-slate-400">未入力</span>
                      )}
                    </div>
                  </div>

                  <div>
                    <label className="block text-sm font-medium text-slate-700 mb-1">総出店資金</label>
                    <input type="number" value={totalFundingRequired} onChange={(e) => setTotalFundingRequired(e.target.value)}
                      className="w-full px-3 py-2 border border-slate-300 rounded-md focus:outline-none focus:ring-2 focus:ring-blue-500" />
                  </div>
                  <div>
                    <label className="block text-sm font-medium text-slate-700 mb-1">本部負担額 (融資調達分等)</label>
                    <input type="number" value={headOfficeFunding} onChange={(e) => setHeadOfficeFunding(e.target.value)}
                      className="w-full px-3 py-2 border border-slate-300 rounded-md focus:outline-none focus:ring-2 focus:ring-blue-500" />
                  </div>
                  <div>
                    <label className="block text-sm font-medium text-slate-700 mb-1">FS募集予定額</label>
                    <input type="number" value={plannedFsFunding} onChange={(e) => setPlannedFsFunding(e.target.value)}
                      className="w-full px-3 py-2 border border-slate-300 rounded-md focus:outline-none focus:ring-2 focus:ring-blue-500" />
                  </div>
                  <div className="grid grid-cols-2 gap-4">
                    <div>
                      <label className="block text-sm font-medium text-slate-700 mb-1">募集口数</label>
                      <input type="number" value={targetUnits} onChange={(e) => setTargetUnits(e.target.value)}
                        className="w-full px-3 py-2 border border-slate-300 rounded-md focus:outline-none focus:ring-2 focus:ring-blue-500" />
                    </div>
                    <div>
                      <label className="block text-sm font-medium text-slate-700 mb-1">1口あたり金額</label>
                      <input type="number" value={amountPerUnit} onChange={(e) => setAmountPerUnit(e.target.value)}
                        className="w-full px-3 py-2 border border-slate-300 rounded-md focus:outline-none focus:ring-2 focus:ring-blue-500" />
                    </div>
                  </div>
                  
                  <h3 className="font-semibold text-slate-700 border-b pb-2 pt-4">銀行融資設定</h3>
                  
                  {/* 銀行融資チェック */}
                  <div className="bg-slate-50 p-3 rounded-md border border-slate-200 text-sm mb-4">
                    <div className="flex justify-between items-center">
                      <span className="text-slate-600 font-medium">返済総額チェック</span>
                      {(bankLoanAmount !== "" && bankRepaymentTermMonths !== "" && monthlyBankRepayment !== "") ? (
                        (parseInt(monthlyBankRepayment) * parseInt(bankRepaymentTermMonths)) >= parseInt(bankLoanAmount) ? (
                          <span className="text-emerald-600 font-bold flex items-center gap-1"><CheckCircle2 size={14}/>OK</span>
                        ) : (
                          <span className="text-red-500 font-medium">警告: 単純返済総額が借入額を下回っています</span>
                        )
                      ) : (
                        <span className="text-slate-400">未入力</span>
                      )}
                    </div>
                  </div>

                  <div className="grid grid-cols-2 gap-4">
                    <div>
                      <label className="block text-sm font-medium text-slate-700 mb-1">借入額</label>
                      <input type="number" value={bankLoanAmount} onChange={(e) => setBankLoanAmount(e.target.value)}
                        className="w-full px-3 py-2 border border-slate-300 rounded-md focus:outline-none focus:ring-2 focus:ring-blue-500" />
                    </div>
                    <div>
                      <label className="block text-sm font-medium text-slate-700 mb-1">年利 (%)</label>
                      <input type="number" step="0.1" value={annualInterestRate} onChange={(e) => setAnnualInterestRate(e.target.value)}
                        className="w-full px-3 py-2 border border-slate-300 rounded-md focus:outline-none focus:ring-2 focus:ring-blue-500" />
                    </div>
                  </div>
                  <div className="grid grid-cols-2 gap-4">
                    <div>
                      <label className="block text-sm font-medium text-slate-700 mb-1">借入日</label>
                      <input type="date" value={bankLoanDate} onChange={(e) => setBankLoanDate(e.target.value)}
                        className="w-full px-3 py-2 border border-slate-300 rounded-md focus:outline-none focus:ring-2 focus:ring-blue-500" />
                    </div>
                    <div>
                      <label className="block text-sm font-medium text-slate-700 mb-1">返済開始日</label>
                      <input type="date" value={bankRepaymentStartDate} onChange={(e) => setBankRepaymentStartDate(e.target.value)}
                        className="w-full px-3 py-2 border border-slate-300 rounded-md focus:outline-none focus:ring-2 focus:ring-blue-500" />
                    </div>
                  </div>
                  <div className="grid grid-cols-2 gap-4">
                    <div>
                      <label className="block text-sm font-medium text-slate-700 mb-1">返済期間 (月数)</label>
                      <input type="number" value={bankRepaymentTermMonths} onChange={(e) => setBankRepaymentTermMonths(e.target.value)}
                        className="w-full px-3 py-2 border border-slate-300 rounded-md focus:outline-none focus:ring-2 focus:ring-blue-500" />
                    </div>
                    <div>
                      <label className="block text-sm font-medium text-slate-700 mb-1">毎月の予定返済額</label>
                      <input type="number" value={monthlyBankRepayment} onChange={(e) => setMonthlyBankRepayment(e.target.value)}
                        className="w-full px-3 py-2 border border-slate-300 rounded-md focus:outline-none focus:ring-2 focus:ring-blue-500" />
                    </div>
                  </div>
                  <div>
                    <label className="block text-sm font-medium text-slate-700 mb-1">融資備考</label>
                    <textarea value={bankLoanNotes} onChange={(e) => setBankLoanNotes(e.target.value)} rows={1}
                      className="w-full px-3 py-2 border border-slate-300 rounded-md focus:outline-none focus:ring-2 focus:ring-blue-500" />
                  </div>
                </div>
              </div>
              
              <div className="mt-8 pt-4 border-t border-slate-100 flex justify-end gap-3">
                <button type="button" onClick={() => setIsModalOpen(false)}
                  className="px-4 py-2 text-slate-600 font-medium hover:bg-slate-100 rounded-md transition-colors">
                  キャンセル
                </button>
                <button type="submit"
                  className="px-6 py-2 bg-blue-600 text-white font-medium rounded-md hover:bg-blue-700 transition-colors shadow-sm">
                  店舗を登録
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
