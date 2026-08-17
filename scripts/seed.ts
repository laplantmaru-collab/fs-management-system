import { doc, setDoc, collection, writeBatch } from "firebase/firestore";
import { db } from "../src/lib/firebase"; // src外から実行するため相対パス

const seedData = async () => {
  try {
    console.log("Seeding data to Firestore Emulator...");
    const batch = writeBatch(db);

    // 1. 店舗(Store)の作成
    const storeId = "store-umeda-01";
    const storeRef = doc(db, "stores", storeId);
    batch.set(storeRef, {
      name: "梅田店",
      openedAt: "2024-04-01",
      operationStatus: "営業中",
      repaymentStatus: "返済中",
      fsCooperationFeeRate: 0.15,
      taxReserveRate: 0.50,
      businessReserveRate: 0.10,
      notes: "ダミー店舗",
      createdAt: new Date().toISOString(),
      updatedAt: new Date().toISOString(),
    });

    // 2. 参加者(Participants)の作成
    const participantIds = ["p-A", "p-B", "p-C", "p-D", "p-E"];
    const participantNames = ["山田 太郎 (A)", "鈴木 次郎 (B)", "佐藤 三郎 (C)", "高橋 四郎 (D)", "田中 五郎 (E)"];
    
    participantIds.forEach((id, index) => {
      const ref = doc(db, "participants", id);
      batch.set(ref, {
        name: participantNames[index],
        department: "営業部",
        role: "SV",
        status: "返済中",
        notes: "ダミー参加者",
        createdAt: new Date().toISOString(),
        updatedAt: new Date().toISOString(),
      });
    });

    // 3. 貸付(Loans)の作成
    // 各参加者が梅田店に200万円ずつ貸付。総額1,000万円。
    // うち、各自60万円が返済済みで、残高は各自140万円（合計700万円）。
    const loanIds: string[] = [];
    participantIds.forEach((pid, index) => {
      const loanId = `loan-umeda-${pid}`;
      loanIds.push(loanId);
      const ref = doc(db, "loans", loanId);
      batch.set(ref, {
        storeId: storeId,
        participantId: pid,
        amount: 2000000,
        repaidAmount: 600000,
        balance: 1400000,
        loanedAt: "2024-03-15",
        status: "返済中",
        createdAt: new Date().toISOString(),
        updatedAt: new Date().toISOString(),
      });
    });

    // 4. 返済履歴(Repayments)の作成
    // 各自60万円の返済履歴を作る（合計300万円）
    loanIds.forEach((lid, index) => {
      const repId = `rep-${lid}-01`;
      const ref = doc(db, "repayments", repId);
      batch.set(ref, {
        loanId: lid,
        storeId: storeId,
        participantId: participantIds[index],
        amount: 600000,
        repaidAt: "2025-04-10",
        notes: "初回返済",
        createdAt: new Date().toISOString(),
        updatedAt: new Date().toISOString(),
      });
    });

    // 5. 月次実績(MonthlyPerformances)の作成
    // 直近3ヶ月の利益：80万、100万、120万 (平均100万)
    // FS控除前利益から逆算するか、ここでは簡易的に repaymentCapacity が 80万、100万、120万 になるように設定。
    // 例として FS控除前利益 を 4倍程度に設定し、計算結果がそれに近くなるようにする（0.15 + 0.50 + 0.10 = 0.75引かれるので残りは0.25。よって利益は4倍必要）
    // つまり FS控除前利益を 320万、400万、480万 とする。
    
    const months = ["2026-05", "2026-06", "2026-07"];
    const baseProfits = [3200000, 4000000, 4800000]; // FS控除前利益
    const bankRepayments = [0, 0, 0]; // 銀行返済は0とする
    
    months.forEach((month, index) => {
      const pfBefore = baseProfits[index];
      const fsFee = pfBefore * 0.15;
      const tax = pfBefore * 0.50;
      const bizRes = pfBefore * 0.10;
      const bankRep = bankRepayments[index];
      const repCap = pfBefore - fsFee - tax - bankRep - bizRes; // 80万, 100万, 120万
      
      const mpId = `mp-umeda-${month}`;
      const ref = doc(db, "monthly_performances", mpId);
      batch.set(ref, {
        storeId: storeId,
        yearMonth: month,
        sales: pfBefore * 3, // 適当な売上
        profitBeforeFsDeduction: pfBefore,
        fsCooperationFeeRate: 0.15,
        fsCooperationFee: fsFee,
        taxReserveRate: 0.50,
        taxReserve: tax,
        bankRepayment: bankRep,
        businessReserveRate: 0.10,
        businessReserve: bizRes,
        repaymentCapacity: repCap,
        actualRepaymentAmount: 0,
        remainingRepaymentCapacity: repCap,
        repaymentStatus: "未返済",
        notes: "ダミー実績",
        createdAt: new Date().toISOString(),
        updatedAt: new Date().toISOString(),
      });
    });

    await batch.commit();
    console.log("Seeding complete!");
    process.exit(0);
  } catch (error) {
    console.error("Error seeding data:", error);
    process.exit(1);
  }
};

seedData();
