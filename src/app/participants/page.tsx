"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { getParticipants, addParticipant, deleteParticipant } from "@/lib/api";
import { Users, Plus, X, Trash2 } from "lucide-react";
import clsx from "clsx";

type ParticipantSummary = Awaited<ReturnType<typeof getParticipants>>[0];

export default function ParticipantsPage() {
  const [participants, setParticipants] = useState<ParticipantSummary[]>([]);
  const [loading, setLoading] = useState(true);
  const [isModalOpen, setIsModalOpen] = useState(false);

  // Form state
  const [name, setName] = useState("");
  const [department, setDepartment] = useState("");
  const [role, setRole] = useState("");
  const [notes, setNotes] = useState("");

  const loadData = () => {
    setLoading(true);
    getParticipants().then(res => {
      setParticipants(res);
      setLoading(false);
    });
  };

  useEffect(() => {
    loadData();
  }, []);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!name || !department || !role) return;

    await addParticipant({ name, department, role, notes });
    setIsModalOpen(false);
    loadData(); // 再読み込み
  };



  if (loading && participants.length === 0) return <div className="flex justify-center items-center h-64">Loading...</div>;

  return (
    <div>
      <div className="flex justify-between items-center mb-8">
        <h1 className="text-2xl font-bold flex items-center gap-2 text-slate-900">
          <Users className="text-slate-500" />
          参加者管理
        </h1>
        <button 
          onClick={() => setIsModalOpen(true)}
          className="btn-primary flex items-center gap-2"
        >
          <Plus size={16} /> 参加者を追加
        </button>
      </div>

      <div className="card p-0 overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse whitespace-nowrap">
            <thead>
              <tr className="bg-slate-50 border-b border-slate-200">
                <th className="p-4 font-semibold text-sm text-slate-600">氏名</th>
                <th className="p-4 font-semibold text-sm text-slate-600">所属 / 役職</th>
                <th className="p-4 font-semibold text-sm text-slate-600 text-center">参加店舗数</th>
                <th className="p-4 font-semibold text-sm text-slate-600 text-right">FS貸付総額</th>
                <th className="p-4 font-semibold text-sm text-slate-600 text-right">FS返済済総額</th>
                <th className="p-4 font-semibold text-sm text-slate-600 text-right">FS貸付残高</th>
                <th className="p-4 font-semibold text-sm text-slate-600 text-center">ステータス</th>
                <th className="p-4 font-semibold text-sm text-slate-600">操作</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {participants.map((p) => (
                <tr key={p.id} className="hover:bg-slate-50/50 transition-colors">
                  <td className="p-4 font-medium text-slate-900">{p.name}</td>
                  <td className="p-4">
                    <div className="text-sm text-slate-700">{p.department}</div>
                    <div className="text-xs text-slate-500">{p.role}</div>
                  </td>
                  <td className="p-4 text-center text-slate-700">{p.storeCount} 店舗</td>
                  <td className="p-4 text-right text-slate-600">{p.totalLoans.toLocaleString()}円</td>
                  <td className="p-4 text-right text-slate-600">{p.totalRepaid.toLocaleString()}円</td>
                  <td className="p-4 text-right font-bold text-slate-900">{p.totalBalance.toLocaleString()}円</td>
                  <td className="p-4 text-center">
                    <span className={clsx(
                      "px-2.5 py-1 rounded-full text-xs font-medium border",
                      p.totalBalance > 0 
                        ? "bg-blue-50 text-blue-700 border-blue-200" 
                        : p.totalLoans > 0 ? "bg-emerald-50 text-emerald-700 border-emerald-200" : "bg-slate-100 text-slate-600 border-slate-200"
                    )}>
                      {p.totalBalance > 0 ? "貸付中" : p.totalLoans > 0 ? "完済" : "貸付なし"}
                    </span>
                  </td>
                  <td className="p-4 flex gap-3 items-center">
                    <Link href={`/participants/${p.id}`} className="text-sm text-blue-600 hover:underline font-medium">
                      詳細を見る
                    </Link>
                  </td>
                </tr>
              ))}
              
              {participants.length === 0 && (
                <tr>
                  <td colSpan={8} className="p-8 text-center text-slate-500">
                    登録されている参加者がいません。
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </div>

      {/* 参加者追加モーダル */}
      {isModalOpen && (
        <div className="fixed inset-0 bg-slate-900/50 flex items-center justify-center z-50 p-4">
          <div className="bg-white rounded-lg shadow-xl w-full max-w-md overflow-hidden">
            <div className="flex justify-between items-center p-4 border-b border-slate-100">
              <h2 className="text-lg font-bold text-slate-900">参加者を追加</h2>
              <button onClick={() => setIsModalOpen(false)} className="text-slate-400 hover:text-slate-600">
                <X size={20} />
              </button>
            </div>
            
            <form onSubmit={handleSubmit} className="p-4 space-y-4">
              <div>
                <label className="block text-sm font-medium text-slate-700 mb-1">氏名 <span className="text-red-500">*</span></label>
                <input 
                  type="text" 
                  value={name} 
                  onChange={(e) => setName(e.target.value)} 
                  className="w-full px-3 py-2 border border-slate-300 rounded-md focus:outline-none focus:ring-2 focus:ring-blue-500"
                  required
                />
              </div>
              <div className="grid grid-cols-2 gap-4">
                <div>
                  <label className="block text-sm font-medium text-slate-700 mb-1">所属 <span className="text-red-500">*</span></label>
                  <input 
                    type="text" 
                    value={department} 
                    onChange={(e) => setDepartment(e.target.value)} 
                    className="w-full px-3 py-2 border border-slate-300 rounded-md focus:outline-none focus:ring-2 focus:ring-blue-500"
                    placeholder="例: 営業部"
                    required
                  />
                </div>
                <div>
                  <label className="block text-sm font-medium text-slate-700 mb-1">役職 <span className="text-red-500">*</span></label>
                  <input 
                    type="text" 
                    value={role} 
                    onChange={(e) => setRole(e.target.value)} 
                    className="w-full px-3 py-2 border border-slate-300 rounded-md focus:outline-none focus:ring-2 focus:ring-blue-500"
                    placeholder="例: SV"
                    required
                  />
                </div>
              </div>
              <div>
                <label className="block text-sm font-medium text-slate-700 mb-1">備考</label>
                <textarea 
                  value={notes} 
                  onChange={(e) => setNotes(e.target.value)} 
                  className="w-full px-3 py-2 border border-slate-300 rounded-md focus:outline-none focus:ring-2 focus:ring-blue-500"
                  rows={3}
                ></textarea>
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
                  登録する
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
