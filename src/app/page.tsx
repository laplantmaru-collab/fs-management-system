"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { getDashboardData } from "@/lib/api";
import { Store, JapaneseYen, CheckCircle2, AlertCircle, Calendar, AlertTriangle, TrendingDown, Clock, SearchX, X } from "lucide-react";
import clsx from "clsx";

type DashboardData = Awaited<ReturnType<typeof getDashboardData>>;

export default function Dashboard() {
  const router = useRouter();
  const [data, setData] = useState<DashboardData | null>(null);
  const [loading, setLoading] = useState(true);
  
  // 対象月の指定
  const d = new Date();
  d.setMonth(d.getMonth() - 1);
  const defaultMonth = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`;
  const [targetYearMonth, setTargetYearMonth] = useState(defaultMonth);

  // フィルタとソート
  const [filterType, setFilterType] = useState<string | null>(null);
  const [sortField, setSortField] = useState<string | null>(null);
  const [sortOrder, setSortOrder] = useState<'asc' | 'desc'>('desc');

  useEffect(() => {
    setLoading(true);
    getDashboardData(targetYearMonth).then((res) => {
      setData(res);
      setLoading(false);
    });
  }, [targetYearMonth]);

  if (loading && !data) {
    return <div className="flex justify-center items-center h-64">Loading...</div>;
  }

  if (!data) return null;

  // フィルタ適用
  let filteredStores = data.storeSummaries;
  if (filterType === 'missing') filteredStores = filteredStores.filter(s => s.isMissingPerformance);
  if (filterType === 'nocapacity') filteredStores = filteredStores.filter(s => s.isNoCapacity);
  if (filterType === 'unpredictable') filteredStores = filteredStores.filter(s => s.isUnpredictable);

  // 独自の初期ソート順: 未登録 > 原資なし > 予測不可 > その他
  // ※将来的にトレンドベースのアラートや新店除外の概念を追加しやすいよう、ここで優先度をスコア化しています。
  const getSeverity = (s: any) => {
    if (s.isMissingPerformance) return 3;
    if (s.isNoCapacity) return 2;
    if (s.isUnpredictable) return 1;
    return 0;
  };

  // ソート適用
  const sortedStores = [...filteredStores].sort((a, b) => {
    if (!sortField) {
      // 初期ソート: 警告レベル順、その中で残高順
      const diff = getSeverity(b) - getSeverity(a);
      if (diff !== 0) return diff;
      return b.totalBalance - a.totalBalance;
    }

    let aValue: any, bValue: any;
    switch (sortField) {
      case 'name':
        aValue = a.store.name;
        bValue = b.store.name;
        break;
      case 'balance':
        aValue = a.totalBalance;
        bValue = b.totalBalance;
        break;
      case 'capacity':
        aValue = a.targetPerformance?.repaymentCapacity || 0;
        bValue = b.targetPerformance?.repaymentCapacity || 0;
        break;
      case 'months':
        aValue = a.monthsToComplete;
        bValue = b.monthsToComplete;
        if (aValue < 0) aValue = 9999;
        if (bValue < 0) bValue = 9999;
        break;
      default:
        aValue = 0; bValue = 0;
    }

    if (aValue < bValue) return sortOrder === 'asc' ? -1 : 1;
    if (aValue > bValue) return sortOrder === 'asc' ? 1 : -1;
    return 0;
  });

  const handleSort = (field: string) => {
    if (sortField === field) {
      setSortOrder(sortOrder === 'asc' ? 'desc' : 'asc');
    } else {
      setSortField(field);
      setSortOrder('desc');
    }
  };

  const getSortIcon = (field: string) => {
    if (sortField !== field) return <span className="text-slate-300 ml-1">↕</span>;
    return <span className="text-blue-500 ml-1">{sortOrder === 'asc' ? '↑' : '↓'}</span>;
  };

  // 警告件数のカウント
  const missingCount = data.storeSummaries.filter(s => s.isMissingPerformance).length;
  const noCapacityCount = data.storeSummaries.filter(s => s.isNoCapacity).length;
  const unpredictableCount = data.storeSummaries.filter(s => s.isUnpredictable).length;

  const targetMonthStr = data.targetYearMonth ? parseInt(data.targetYearMonth.split('-')[1], 10) + '月' : '今月';

  return (
    <div>
      <div className="flex justify-between items-center mb-6">
        <h1 className="text-2xl font-bold text-slate-900">ダッシュボード</h1>
        <div className="flex items-center gap-2 bg-white px-3 py-1.5 rounded-lg border border-slate-200 shadow-sm">
          <Calendar size={18} className="text-slate-500" />
          <label className="text-sm font-medium text-slate-700">対象月:</label>
          <input 
            type="month" 
            value={targetYearMonth} 
            onChange={(e) => setTargetYearMonth(e.target.value)}
            className="text-sm font-bold text-slate-900 focus:outline-none bg-transparent"
          />
        </div>
      </div>

      {/* サマリーカード群 */}
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4 mb-6">
        <div className="card flex items-center p-5">
          <div className="p-3 rounded-full bg-indigo-100 text-indigo-600 mr-4">
            <Store size={22} />
          </div>
          <div>
            <p className="stat-label">FS対象店舗数</p>
            <p className="stat-value">{data.summary.storeCount}<span className="text-sm font-normal text-slate-500 ml-1">店舗</span></p>
            <p className="text-xs text-slate-500 mt-1">
              返済中: <span className="font-medium text-blue-600">{data.summary.repayingStoreCount}</span> / 完済: <span className="font-medium text-emerald-600">{data.summary.completedStoreCount}</span>
            </p>
          </div>
        </div>

        <div className="card flex items-center p-5">
          <div className="p-3 rounded-full bg-blue-100 text-blue-600 mr-4">
            <JapaneseYen size={22} />
          </div>
          <div>
            <p className="stat-label">FS貸付残高</p>
            <p className="stat-value">{data.summary.totalBalance.toLocaleString()}<span className="text-sm font-normal text-slate-500 ml-1">円</span></p>
            <p className="text-xs text-slate-500 mt-1">
              当初FS貸付総額: {data.summary.totalLoans.toLocaleString()}円
            </p>
          </div>
        </div>
        
        <div className="card flex items-center p-5">
          <div className="p-3 rounded-full bg-emerald-100 text-emerald-600 mr-4">
            <TrendingDown size={22} />
          </div>
          <div>
            <p className="stat-label">{targetMonthStr} 返済可能額</p>
            <p className="stat-value">{data.summary.totalRepaymentCapacityThisMonth.toLocaleString()}<span className="text-sm font-normal text-slate-500 ml-1">円</span></p>
            <p className="text-xs text-slate-500 mt-1">
              今月実行済: {data.summary.totalActualRepaymentAmountThisMonth.toLocaleString()}円
            </p>
          </div>
        </div>

        <div className="card flex items-center p-5">
          <div className="p-3 rounded-full bg-amber-100 text-amber-600 mr-4">
            <JapaneseYen size={22} />
          </div>
          <div>
            <p className="stat-label">{targetMonthStr} FS業務報酬</p>
            <p className="stat-value">{data.summary.totalFsFeeAmountThisMonth.toLocaleString()}<span className="text-sm font-normal text-slate-500 ml-1">円</span></p>
            <p className="text-xs text-slate-500 mt-1">
              累計FS業務報酬: {data.summary.totalFsFeeAmount.toLocaleString()}円
            </p>
          </div>
        </div>
      </div>

      {/* 要確認ステータスエリア */}
      <div className="bg-white rounded-lg border border-red-100 shadow-sm p-4 mb-6 flex flex-wrap items-center gap-4">
        <div className="flex items-center gap-2 text-slate-800 font-bold mr-2">
          <AlertTriangle size={18} className="text-red-500" />
          要確認
        </div>
        
        <button 
          onClick={() => setFilterType(filterType === 'missing' ? null : 'missing')}
          className={clsx(
            "flex items-center gap-1.5 px-3 py-1.5 rounded-full text-xs font-bold transition-colors border",
            filterType === 'missing' ? "bg-red-500 text-white border-red-600" :
            missingCount > 0 ? "bg-red-50 text-red-600 border-red-200 hover:bg-red-100" : "bg-slate-50 text-slate-400 border-slate-200 opacity-50 cursor-not-allowed"
          )}
          disabled={missingCount === 0}
        >
          月次未登録 <span className={clsx("px-1.5 py-0.5 rounded-full bg-white/80 text-[10px]", filterType === 'missing' ? "text-red-600" : "text-red-500")}>{missingCount}</span>
        </button>

        <button 
          onClick={() => setFilterType(filterType === 'nocapacity' ? null : 'nocapacity')}
          className={clsx(
            "flex items-center gap-1.5 px-3 py-1.5 rounded-full text-xs font-bold transition-colors border",
            filterType === 'nocapacity' ? "bg-amber-500 text-white border-amber-600" :
            noCapacityCount > 0 ? "bg-amber-50 text-amber-600 border-amber-200 hover:bg-amber-100" : "bg-slate-50 text-slate-400 border-slate-200 opacity-50 cursor-not-allowed"
          )}
          disabled={noCapacityCount === 0}
        >
          返済原資なし <span className={clsx("px-1.5 py-0.5 rounded-full bg-white/80 text-[10px]", filterType === 'nocapacity' ? "text-amber-600" : "text-amber-500")}>{noCapacityCount}</span>
        </button>

        <button 
          onClick={() => setFilterType(filterType === 'unpredictable' ? null : 'unpredictable')}
          className={clsx(
            "flex items-center gap-1.5 px-3 py-1.5 rounded-full text-xs font-bold transition-colors border",
            filterType === 'unpredictable' ? "bg-purple-500 text-white border-purple-600" :
            unpredictableCount > 0 ? "bg-purple-50 text-purple-600 border-purple-200 hover:bg-purple-100" : "bg-slate-50 text-slate-400 border-slate-200 opacity-50 cursor-not-allowed"
          )}
          disabled={unpredictableCount === 0}
        >
          完済予測不可 <span className={clsx("px-1.5 py-0.5 rounded-full bg-white/80 text-[10px]", filterType === 'unpredictable' ? "text-purple-600" : "text-purple-500")}>{unpredictableCount}</span>
        </button>

        {filterType && (
          <button onClick={() => setFilterType(null)} className="ml-auto flex items-center gap-1 text-sm text-slate-500 hover:text-slate-800">
            <X size={14} /> フィルタ解除
          </button>
        )}
      </div>

      {/* 店舗一覧 */}
      <h2 className="text-lg font-bold mb-4 text-slate-900">対象店舗一覧</h2>
      <div className="card p-0 overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-left whitespace-nowrap">
            <thead>
              <tr className="bg-slate-50 border-b border-slate-200">
                <th className="p-4 font-semibold text-sm text-slate-600 cursor-pointer hover:bg-slate-100 transition-colors select-none" onClick={() => handleSort('name')}>
                  店舗名 {getSortIcon('name')}
                </th>
                <th className="p-4 font-semibold text-sm text-slate-600 text-center">FS全体状態</th>
                <th className="p-4 font-semibold text-sm text-slate-600 text-right cursor-pointer hover:bg-slate-100 transition-colors select-none" onClick={() => handleSort('balance')}>
                  FS貸付残高 {getSortIcon('balance')}
                </th>
                <th className="p-4 font-semibold text-sm text-slate-600 text-right cursor-pointer hover:bg-slate-100 transition-colors select-none" onClick={() => handleSort('capacity')}>
                  {targetMonthStr} SV返済原資 {getSortIcon('capacity')}
                </th>
                <th className="p-4 font-semibold text-sm text-slate-600 text-center">{targetMonthStr} 返済状態</th>
                <th className="p-4 font-semibold text-sm text-slate-600 text-right">{targetMonthStr} FS業務報酬</th>
                <th className="p-4 font-semibold text-sm text-slate-600 text-center cursor-pointer hover:bg-slate-100 transition-colors select-none" onClick={() => handleSort('months')}>
                  完済予測 {getSortIcon('months')}
                </th>
                <th className="p-4 font-semibold text-sm text-slate-600">要注意</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {sortedStores.map((summary) => (
                <tr 
                  key={summary.store.id} 
                  className="hover:bg-blue-50/30 transition-colors cursor-pointer group"
                  onClick={() => router.push(`/stores/${summary.store.id}`)}
                >
                  <td className="p-4">
                    <span className="font-bold text-slate-800 group-hover:text-blue-600 transition-colors">
                      {summary.store.name}
                    </span>
                  </td>
                  <td className="p-4 text-center">
                    <span className={clsx(
                      "px-2 py-0.5 rounded text-xs font-medium border",
                      summary.overallRepaymentStatus === "completed" ? "bg-emerald-50 text-emerald-700 border-emerald-200" :
                      summary.overallRepaymentStatus === "repaying" ? "bg-blue-50 text-blue-700 border-blue-200" :
                      "bg-slate-50 text-slate-600 border-slate-200"
                    )}>
                      {summary.overallRepaymentStatus === "completed" ? "完済" : summary.overallRepaymentStatus === "repaying" ? "返済中" : "返済前"}
                    </span>
                  </td>
                  <td className="p-4 text-right font-bold text-slate-900">{summary.totalBalance.toLocaleString()}円</td>
                  <td className="p-4 text-right font-medium text-slate-700">
                    {summary.targetPerformance ? `${summary.targetPerformance.repaymentCapacity.toLocaleString()}円` : "-"}
                  </td>
                  <td className="p-4 text-center">
                    {summary.targetPerformance ? (
                      <span className={clsx(
                        "inline-flex items-center gap-1 px-2 py-0.5 rounded text-xs font-medium border",
                        summary.targetPerformance.repaymentStatus === "返済完了" ? "bg-emerald-100 text-emerald-700 border-emerald-200" :
                        summary.targetPerformance.repaymentStatus === "一部返済済" ? "bg-amber-100 text-amber-700 border-amber-200" :
                        summary.targetPerformance.repaymentStatus === "未返済" && summary.targetPerformance.repaymentCapacity > 0 ? "bg-blue-100 text-blue-700 border-blue-200" :
                        summary.targetPerformance.cashDeficit && summary.targetPerformance.cashDeficit > 0 ? "bg-rose-100 text-rose-700 border-rose-200" :
                        "bg-slate-100 text-slate-600 border-slate-200"
                      )}>
                        {summary.targetPerformance.repaymentStatus === "未返済" && summary.targetPerformance.repaymentCapacity > 0 ? "返済可能" : 
                         summary.targetPerformance.cashDeficit && summary.targetPerformance.cashDeficit > 0 ? "資金不足" :
                         summary.targetPerformance.repaymentStatus === "未返済" ? "原資なし" : summary.targetPerformance.repaymentStatus}
                      </span>
                    ) : (
                      <span className="text-slate-400 text-xs">-</span>
                    )}
                  </td>
                  <td className="p-4 text-right text-slate-600">
                    {summary.targetPerformance ? `${summary.targetPerformance.fsFeeAmount.toLocaleString()}円` : "-"}
                  </td>
                  <td className="p-4 text-center text-sm">
                    {summary.totalBalance === 0 && summary.fsLoanFunding > 0 ? (
                      <span className="text-emerald-600 font-medium">完済</span>
                    ) : summary.fsLoanFunding === 0 ? (
                      <span className="text-slate-400">貸付なし</span>
                    ) : summary.monthsToComplete > 0 ? (
                      <div className="flex items-center justify-center gap-1 text-slate-700">
                        <Clock size={14} className="text-slate-400" />
                        <span>{Math.ceil(summary.monthsToComplete)} か月</span>
                      </div>
                    ) : (
                      <span className="text-slate-400 text-xs">予測不可</span>
                    )}
                  </td>
                  <td className="p-4 flex gap-1.5 flex-wrap">
                    {summary.isMissingPerformance && (
                      <span className="px-2 py-0.5 rounded bg-red-100 text-red-700 text-[10px] font-bold border border-red-200 whitespace-nowrap">月次未登録</span>
                    )}
                    {summary.isNoCapacity && (
                      <span className="px-2 py-0.5 rounded bg-amber-100 text-amber-700 text-[10px] font-bold border border-amber-200 whitespace-nowrap">原資なし</span>
                    )}
                    {summary.isUnpredictable && (
                      <span className="px-2 py-0.5 rounded bg-purple-100 text-purple-700 text-[10px] font-bold border border-purple-200 whitespace-nowrap">予測不可</span>
                    )}
                  </td>
                </tr>
              ))}
              
              {sortedStores.length === 0 && (
                <tr>
                  <td colSpan={8} className="p-12 text-center text-slate-500">
                    <SearchX size={32} className="mx-auto mb-3 text-slate-300" />
                    <p>該当する店舗が見つかりませんでした。</p>
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}
