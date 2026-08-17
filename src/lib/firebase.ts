import { initializeApp, getApps, getApp } from "firebase/app";
import { getFirestore, connectFirestoreEmulator } from "firebase/firestore";

// 今回はMVPおよびローカル開発・テスト用途なので、ダミープロジェクト設定を使用
const firebaseConfig = {
  projectId: "demo-fs-management",
  apiKey: "demo-key"
};

// Initialize Firebase
const app = !getApps().length ? initializeApp(firebaseConfig) : getApp();
const db = getFirestore(app);

// 開発環境（エミュレータ）への接続
if (process.env.NODE_ENV === "development" || process.env.USE_EMULATOR === "true") {
  // すでにエミュレータに接続済みの場合のエラーを防ぐ
  try {
    connectFirestoreEmulator(db, "127.0.0.1", 8080);
  } catch (e) {
    console.log("Firestore emulator is already connected.");
  }
}

export { app, db };
