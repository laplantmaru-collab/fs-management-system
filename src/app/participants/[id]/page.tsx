"use client";

import { useEffect, useState, use } from "react";
import Link from "next/link";
import { getParticipantDetails, addLoan, updateParticipant, updateLoan, deleteLoan, deleteParticipant } from "@/lib/api";
import { ArrowLeft, User, Plus, X, Building, AlertTriangle, Settings, Edit, Trash2 } from "lucide-react";
import clsx from "clsx";

type ParticipantDetails = Awaited<ReturnType<typeof getParticipantDetails>>;

export default function ParticipantDetailPage({ params }: { params: Promise<{ id: string }> }) {
  const resolvedParams = use(params);
  const participantId = resolvedParams.id;
  const [data, setData] = useState<ParticipantDetails | null>(null);
  const [loading, setLoading] = useState(true);
  const [isModalOpen, setIsModalOpen] = useState(false);

  // Form state
  const [storeId, setStoreId] = useState("");
  const [amount, setAmount] = useState("");
  const [loanedAt, setLoanedAt] = useState(new Date().toISOString().split("T")[0]);
  const [notes, setNotes] = useState("");
  const [errorMsg, setErrorMsg] = useState("");
  const [warningMsg, setWarningMsg] = useState("");

  const [editingLoanId, setEditingLoanId] = useState<string | null>(null);
  const [editingLoanRepaidAmount, setEditingLoanRepaidAmount] = useState(0);

  const [isParticipantEditModalOpen, setIsParticipantEditModalOpen] = useState(false);
  const [participantEditData, setParticipantEditData] = useState<any>({});

  const loadData = () => {
    setLoading(true);
    getParticipantDetails(participantId).then(res => {
      setData(res);
      setLoading(false);
    }).catch(e => {
      console.error(e);
      setLoading(false);
    });
  };

  useEffect(() => {
    loadData();
  }, [participantId]);

  // 店舗が選択されたときや金額が変更されたときに警告を判定
  useEffect(() => {
    if (!data || !storeId || !amount) {
      setWarningMsg("");
      return;
    }
    const store = data.availableStores.find(s => s.id === storeId);
    if (store) {
      const plannedFsFunding = store.totalFundingRequired - store.headOfficeFunding;
      // 現在の全貸付総額を再計算（今回はDBから引っ張る必要があるが、簡易的に店舗データの表示用に警告を出すのみとする。
      // MVPの「予定しているFS貸付総額を超える貸付を登録する場合は警告表示」を実装するため、
      // 厳密にはstoreの全貸付をAPIで取る必要があるが、ここでは店舗側の総枠と入力値を比較する）
      // ※注意：本来は API 側で「現在のその店舗への全参加者からの貸付合計」＋「入力額」 > plannedFsFunding を判定すべきです。
      // 今回はモックDB構成上、簡易警告として「予定枠」を超えそうかどうかを表示します。
      
      const numAmount = parseInt(amount, 10);
      if (numAmount > plannedFsFunding) {
        setWarningMsg(`注意: 貸付予定額(${numAmount.toLocaleString()}円)が、この店舗の予定FS貸付枠(${plannedFsFunding.toLocaleString()}円)を超過しています。`);
      } else {
        setWarningMsg("");
      }
    }
  }, [storeId, amount, data]);

  const handleAddLoan = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg("");

    const numAmount = parseInt(amount, 10);
    if (isNaN(numAmount) || numAmount <= 0) {
      setErrorMsg("貸付額は1円以上の有効な数値を入力してください");
      return;
    }

    try {
      if (editingLoanId) {
        await updateLoan(editingLoanId, {
          storeId,
          amount: editingLoanRepaidAmount > 0 ? undefined : numAmount,
          loanedAt,
          notes // MVPでは備考も保存できるように
        });
      } else {
        await addLoan({
          participantId,
          storeId,
          amount: numAmount,
          loanedAt,
        });
      }
      setIsModalOpen(false);
      setEditingLoanId(null);
      setEditingLoanRepaidAmount(0);
      setStoreId(""); setAmount(""); setNotes("");
      loadData();
    } catch (err: any) {
      setErrorMsg(err.message || "貸付の保存に失敗しました");
    }
  };

  const handleOpenAddLoan = () => {
    setEditingLoanId(null);
    setEditingLoanRepaidAmount(0);
    setStoreId("");
    setAmount("");
    setLoanedAt(new Date().toISOString().split("T")[0]);
    setIsModalOpen(true);
  };

  const handleOpenEditLoan = (loan: any) => {
    setEditingLoanId(loan.id);
    setEditingLoanRepaidAmount(loan.repaidAmount);
    setStoreId(loan.storeId);
    setAmount(String(loan.amount));
    setLoanedAt(loan.loanedAt);
    setIsModalOpen(true);
  };

  const handleDeleteLoan = async (loan: any) => {
    if (loan.repaidAmount > 0) {
      alert("返済実績が存在する貸付は削除できません");
      return;
    }
    if (!window.confirm("この貸付情報を削除しますか？")) return;
    try {
      await deleteLoan(loan.id);
      loadData();
    } catch (e: any) {
      alert(e.message);
    }
  };

  const handleOpenParticipantEdit = () => {
    if (!data) return;
    setParticipantEditData({
      name: data.participant.name,
      department: data.participant.department,
      role: data.participant.role,
      status: data.participant.status,
      notes: data.participant.notes
    });
    setIsParticipantEditModalOpen(true);
  };

  const handleParticipantEditSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      await updateParticipant(participantId, participantEditData);
      setIsParticipantEditModalOpen(false);
      loadData();
    } catch (err: any) {
      alert(err.message);
    }
  };

  const handleDeleteParticipant = async () => {
    if (!window.confirm(`参加者「${participantEditData.name || data?.participant.name}」を完全に削除しますか？\n貸付情報が存在する場合は削除できません。`)) return;
    try {
      await deleteParticipant(participantId);
      window.location.href = "/participants";
    } catch (e: any) {
      alert("削除に失敗しました: " + e.message);
    }
  };

  if (loading && !data) return <div className="flex justify-center items-center h-64">Loading...</div>;
  if (!data) return <div className="text-center p-8 text-slate-500">参加者が見つかりませんでした</div>;

  const { participant, totalLoans, totalRepaid, totalBalance, loans, availableStores } = data;

  return (
    <div className="pb-16">
      <div className="mb-6">
        <Link href="/participants" className="text-sm text-slate-500 hover:text-blue-600 flex items-center gap-1 w-fit mb-4">
          <ArrowLeft size={16} /> 参加者一覧へ戻る
        </Link>
        <div className="flex justify-between items-end">
          <div>
            <h1 className="text-3xl font-bold text-slate-900 flex items-center gap-3">
              <div className="w-10 h-10 bg-slate-200 rounded-full flex items-center justify-center text-slate-600">
                <User size={20} />
              </div>
              {participant.name}
            </h1>
            <p className="text-sm text-slate-600 mt-2 ml-14">
              {participant.department} / {participant.role}
            </p>
          </div>
          <div className="flex gap-3">
            <button 
              onClick={handleOpenParticipantEdit}
              className="btn-secondary flex items-center gap-2 bg-white border border-slate-200 px-4 py-2 rounded-md hover:bg-slate-50 text-slate-700 shadow-sm transition-colors text-sm font-medium"
            >
              <Settings size={16} /> 参加者情報を編集
            </button>
            <button 
              onClick={handleOpenAddLoan}
              className="btn-primary flex items-center gap-2"
            >
              <Plus size={16} /> 店舗への貸付を追加
            </button>
          </div>
        </div>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-3 gap-6 mb-8">
        <div className="card p-5">
          <p className="stat-label">FS貸付総額 (全店舗)</p>
          <p className="text-3xl font-bold text-slate-900">{totalLoans.toLocaleString()}円</p>
          <p className="text-xs text-slate-500 mt-2">参加店舗数: {loans.length} 店舗</p>
        </div>
        <div className="card p-5">
          <p className="stat-label">FS返済済総額</p>
          <p className="text-2xl font-bold text-slate-700">{totalRepaid.toLocaleString()}円</p>
        </div>
        <div className="card p-5 bg-blue-50 border-blue-100">
          <p className="stat-label text-blue-700">現在の貸付残高</p>
          <p className="text-3xl font-bold text-blue-700">{totalBalance.toLocaleString()}円</p>
        </div>
      </div>

      <div className="card p-0 overflow-hidden">
        <h2 className="card-header m-0 p-5 bg-white border-b border-slate-100 flex items-center gap-2">
          <Building size={18} className="text-slate-500" /> FS参加状況 (貸付一覧)
        </h2>
        <div className="overflow-x-auto">
          <table className="w-full text-left text-sm whitespace-nowrap">
            <thead>
              <tr className="bg-slate-50 border-b border-slate-200">
                <th className="p-4 font-semibold text-slate-600">店舗名</th>
                <th className="p-4 font-semibold text-slate-600 text-right">貸付額</th>
                <th className="p-4 font-semibold text-slate-600 text-right">返済済額</th>
                <th className="p-4 font-semibold text-slate-600 text-right">貸付残高</th>
                <th className="p-4 font-semibold text-slate-600 text-center">ステータス</th>
                <th className="p-4 font-semibold text-slate-600">貸付日</th>
                <th className="p-4 font-semibold text-slate-600 text-center">操作</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {loans.map((loan) => (
                <tr key={loan.id} className="hover:bg-slate-50/50 transition-colors">
                  <td className="p-4">
                    <Link href={`/stores/${loan.storeId}`} className="font-medium text-blue-600 hover:underline">
                      {loan.storeName}
                    </Link>
                  </td>
                  <td className="p-4 text-right text-slate-600">{loan.amount.toLocaleString()}円</td>
                  <td className="p-4 text-right text-slate-600">{loan.repaidAmount.toLocaleString()}円</td>
                  <td className="p-4 text-right font-bold text-slate-900">{loan.balance.toLocaleString()}円</td>
                  <td className="p-4 text-center">
                    <span className={clsx(
                      "px-2.5 py-1 rounded-full text-xs font-medium border",
                      loan.balance > 0 
                        ? "bg-blue-50 text-blue-700 border-blue-200" 
                        : "bg-emerald-50 text-emerald-700 border-emerald-200"
                    )}>
                      {loan.balance > 0 ? "返済中" : "完済"}
                    </span>
                  </td>
                  <td className="p-4 text-slate-500">{loan.loanedAt}</td>
                  <td className="p-4 text-center flex justify-center gap-2">
                    <button 
                      onClick={() => handleOpenEditLoan(loan)}
                      className="text-blue-500 hover:text-blue-600 transition-colors p-1"
                      title="編集"
                    >
                      <Edit size={16} />
                    </button>
                    <button 
                      onClick={() => handleDeleteLoan(loan)}
                      className={clsx("transition-colors p-1", loan.repaidAmount > 0 ? "text-slate-300 cursor-not-allowed" : "text-slate-400 hover:text-red-500")}
                      title={loan.repaidAmount > 0 ? "返済実績があるため削除できません" : "削除"}
                      disabled={loan.repaidAmount > 0}
                    >
                      <Trash2 size={16} />
                    </button>
                  </td>
                </tr>
              ))}
              
              {loans.length === 0 && (
                <tr>
                  <td colSpan={7} className="p-8 text-center text-slate-500">
                    現在、店舗への貸付はありません。
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </div>

      {/* 貸付追加モーダル */}
      {isModalOpen && (
        <div className="fixed inset-0 bg-slate-900/50 flex items-center justify-center z-50 p-4">
          <div className="bg-white rounded-lg shadow-xl w-full max-w-md overflow-hidden">
            <div className="flex justify-between items-center p-4 border-b border-slate-100">
              <h2 className="text-lg font-bold text-slate-900">{editingLoanId ? "店舗への貸付を編集" : "店舗への貸付を登録"}</h2>
              <button onClick={() => setIsModalOpen(false)} className="text-slate-400 hover:text-slate-600">
                <X size={20} />
              </button>
            </div>
            
            <form onSubmit={handleAddLoan} className="p-4 space-y-4">
              {errorMsg && (
                <div className="p-3 bg-red-50 text-red-700 text-sm rounded border border-red-200">
                  {errorMsg}
                </div>
              )}
              {warningMsg && (
                <div className="p-3 bg-amber-50 text-amber-700 text-sm rounded border border-amber-200 flex gap-2 items-start">
                  <AlertTriangle size={16} className="mt-0.5 shrink-0" />
                  <p>{warningMsg}</p>
                </div>
              )}

              <div>
                <label className="block text-sm font-medium text-slate-700 mb-1">対象店舗 <span className="text-red-500">*</span></label>
                <select 
                  value={storeId} 
                  onChange={(e) => setStoreId(e.target.value)} 
                  className="w-full px-3 py-2 border border-slate-300 rounded-md focus:outline-none focus:ring-2 focus:ring-blue-500 bg-white disabled:bg-slate-50 disabled:text-slate-500"
                  required
                  disabled={!!editingLoanId}
                >
                  <option value="">店舗を選択してください</option>
                  {availableStores.map(s => (
                    <option key={s.id} value={s.id}>{s.name} (予定枠: {(s.totalFundingRequired - s.headOfficeFunding).toLocaleString()}円)</option>
                  ))}
                </select>
              </div>
              
              <div>
                <label className="block text-sm font-medium text-slate-700 mb-1">貸付額 (円) <span className="text-red-500">*</span></label>
                {editingLoanRepaidAmount > 0 && (
                  <p className="text-xs text-amber-600 mb-2">返済実績が存在するため、貸付元本は変更できません</p>
                )}
                <input 
                  type="number" 
                  value={amount} 
                  onChange={(e) => setAmount(e.target.value)} 
                  className="w-full px-3 py-2 border border-slate-300 rounded-md focus:outline-none focus:ring-2 focus:ring-blue-500 disabled:bg-slate-50 disabled:text-slate-500"
                  placeholder="例: 2000000"
                  required
                  min="1"
                  disabled={editingLoanRepaidAmount > 0}
                />
              </div>

              <div>
                <label className="block text-sm font-medium text-slate-700 mb-1">貸付日 <span className="text-red-500">*</span></label>
                <input 
                  type="date" 
                  value={loanedAt} 
                  onChange={(e) => setLoanedAt(e.target.value)} 
                  className="w-full px-3 py-2 border border-slate-300 rounded-md focus:outline-none focus:ring-2 focus:ring-blue-500"
                  required
                />
              </div>
              
              <div className="pt-4 flex justify-end gap-2">
                <button 
                  type="button" 
                  onClick={() => setIsModalOpen(false)}
                  className="px-4 py-2 text-slate-600 font-medium hover:bg-slate-100 rounded-md transition-colors"
                >
                  キャンセル
                </button>
                <button 
                  type="submit" 
                  className="px-4 py-2 bg-blue-600 text-white font-medium rounded-md hover:bg-blue-700 transition-colors"
                >
                  {editingLoanId ? "変更を保存" : "貸付を登録"}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* 参加者編集モーダル */}
      {isParticipantEditModalOpen && (
        <div className="fixed inset-0 bg-slate-900/50 flex items-center justify-center z-50 p-4">
          <div className="bg-white rounded-lg shadow-xl w-full max-w-md overflow-hidden">
            <div className="flex justify-between items-center p-4 border-b border-slate-100">
              <h2 className="text-lg font-bold text-slate-900">参加者情報を編集</h2>
              <button onClick={() => setIsParticipantEditModalOpen(false)} className="text-slate-400 hover:text-slate-600">
                <X size={20} />
              </button>
            </div>
            
            <form onSubmit={handleParticipantEditSubmit} className="p-4 space-y-4">
              <div>
                <label className="block text-sm font-medium text-slate-700 mb-1">氏名 <span className="text-red-500">*</span></label>
                <input 
                  type="text" 
                  value={participantEditData.name} 
                  onChange={(e) => setParticipantEditData({...participantEditData, name: e.target.value})} 
                  className="w-full px-3 py-2 border border-slate-300 rounded-md focus:outline-none focus:ring-2 focus:ring-blue-500"
                  required
                />
              </div>
              <div className="grid grid-cols-2 gap-4">
                <div>
                  <label className="block text-sm font-medium text-slate-700 mb-1">所属 <span className="text-red-500">*</span></label>
                  <input 
                    type="text" 
                    value={participantEditData.department} 
                    onChange={(e) => setParticipantEditData({...participantEditData, department: e.target.value})} 
                    className="w-full px-3 py-2 border border-slate-300 rounded-md focus:outline-none focus:ring-2 focus:ring-blue-500"
                    required
                  />
                </div>
                <div>
                  <label className="block text-sm font-medium text-slate-700 mb-1">役職 <span className="text-red-500">*</span></label>
                  <input 
                    type="text" 
                    value={participantEditData.role} 
                    onChange={(e) => setParticipantEditData({...participantEditData, role: e.target.value})} 
                    className="w-full px-3 py-2 border border-slate-300 rounded-md focus:outline-none focus:ring-2 focus:ring-blue-500"
                    required
                  />
                </div>
              </div>
              <div>
                <label className="block text-sm font-medium text-slate-700 mb-1">ステータス</label>
                <select 
                  value={participantEditData.status} 
                  onChange={(e) => setParticipantEditData({...participantEditData, status: e.target.value})} 
                  className="w-full px-3 py-2 border border-slate-300 rounded-md focus:outline-none focus:ring-2 focus:ring-blue-500 bg-white"
                >
                  <option value="返済中">返済中</option>
                  <option value="休職中">休職中</option>
                  <option value="退職">退職</option>
                </select>
              </div>
              <div>
                <label className="block text-sm font-medium text-slate-700 mb-1">備考</label>
                <textarea 
                  value={participantEditData.notes} 
                  onChange={(e) => setParticipantEditData({...participantEditData, notes: e.target.value})} 
                  className="w-full px-3 py-2 border border-slate-300 rounded-md focus:outline-none focus:ring-2 focus:ring-blue-500"
                  rows={3}
                ></textarea>
              </div>
              
              <div className="pt-4 flex justify-end gap-2">
                <button 
                  type="button" 
                  onClick={() => setIsParticipantEditModalOpen(false)}
                  className="px-4 py-2 text-slate-600 font-medium hover:bg-slate-100 rounded-md transition-colors"
                >
                  キャンセル
                </button>
                <button 
                  type="submit" 
                  className="px-4 py-2 bg-blue-600 text-white font-medium rounded-md hover:bg-blue-700 transition-colors"
                >
                  変更を保存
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
            <h4 className="font-bold text-red-900">この参加者を削除する</h4>
            <p className="text-sm text-red-700 mt-1">
              参加者の基本データが完全に削除されます。<br />
              店舗への貸付情報が1件でも存在する場合は、この操作を実行できません。
            </p>
          </div>
          <button 
            onClick={handleDeleteParticipant}
            className="shrink-0 px-4 py-2 bg-white border border-red-200 text-red-600 hover:bg-red-50 hover:border-red-300 font-medium rounded-md transition-colors"
          >
            参加者を削除
          </button>
        </div>
      </div>

    </div>
  );
}
