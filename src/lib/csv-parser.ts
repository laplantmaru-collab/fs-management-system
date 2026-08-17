import { PlExpenses } from "./mock-db";

export interface ParsedCsvRow {
  storeName: string;
  yearMonth: string;
  sales: number;
  profit: number;
  expenses: PlExpenses;
  raw: any; // 生データ保持用
}

// ダブルクォート等を考慮した簡易CSVパーサー
export const parseCsvLines = (csvText: string): string[][] => {
  const lines: string[][] = [];
  let currentLine: string[] = [];
  let currentValue = "";
  let insideQuotes = false;

  for (let i = 0; i < csvText.length; i++) {
    const char = csvText[i];
    const nextChar = csvText[i + 1];

    if (char === '"') {
      if (insideQuotes && nextChar === '"') {
        currentValue += '"';
        i++; // エスケープされたクォートをスキップ
      } else {
        insideQuotes = !insideQuotes;
      }
    } else if (char === ',' && !insideQuotes) {
      currentLine.push(currentValue);
      currentValue = "";
    } else if ((char === '\n' || char === '\r') && !insideQuotes) {
      if (char === '\r' && nextChar === '\n') {
        i++; // CRLF
      }
      currentLine.push(currentValue);
      lines.push(currentLine);
      currentLine = [];
      currentValue = "";
    } else {
      currentValue += char;
    }
  }

  if (currentValue || currentLine.length > 0) {
    currentLine.push(currentValue);
    lines.push(currentLine);
  }

  // 空行を除外
  return lines.filter(line => line.length > 1 || (line.length === 1 && line[0].trim() !== ""));
};

// L-MARK仮フォーマット用のマッピング処理
// 想定カラム: 店舗名,対象年月,売上,営業利益,ロイヤリティ,人件費,仕入れ,家賃,水道光熱費,通信費,広告宣伝費,損害保険料,支払手数料,雑費
export const mapLMarkCsv = (lines: string[][]): ParsedCsvRow[] => {
  if (lines.length < 2) return [];

  const headers = lines[0].map(h => h.trim());
  const rows = lines.slice(1);

  // カラムインデックスの特定 (将来の列名変更に備える)
  const colIndex = (name: string) => headers.findIndex(h => h.includes(name));

  const idxStore = colIndex("店舗名");
  const idxMonth = colIndex("対象年月");
  const idxSales = colIndex("売上");
  const idxProfit = colIndex("営業利益");
  
  // 経費詳細
  const idxRoyalty = colIndex("ロイヤリティ");
  const idxPersonnel = colIndex("人件費");
  const idxPurchases = colIndex("仕入れ");
  const idxRent = colIndex("家賃");
  const idxUtilities = colIndex("水道光熱費");
  const idxCommunications = colIndex("通信費");
  const idxAdvertising = colIndex("広告宣伝費");
  const idxInsurance = colIndex("損害保険料");
  const idxFees = colIndex("支払手数料");
  const idxMiscellaneous = colIndex("雑費");

  if (idxStore === -1 || idxMonth === -1 || idxSales === -1 || idxProfit === -1) {
    throw new Error("必須項目（店舗名、対象年月、売上、営業利益）のいずれかがCSVのヘッダーに見つかりません。");
  }

  const parseNum = (val: string | undefined) => {
    if (!val) return 0;
    // カンマや円マークなどの記号を除去して数値化
    const clean = val.replace(/[^0-9.-]/g, '');
    return parseInt(clean, 10) || 0;
  };

  return rows.map(row => {
    const getVal = (idx: number) => idx !== -1 ? row[idx] : undefined;
    
    // 対象年月が "2026/08" のようなフォーマットなら "2026-08" に変換
    let yearMonth = getVal(idxMonth)?.trim() || "";
    if (yearMonth.includes("/")) {
      const parts = yearMonth.split("/");
      if (parts.length >= 2) {
        yearMonth = `${parts[0]}-${parts[1].padStart(2, '0')}`;
      }
    } else if (yearMonth.length === 6 && !yearMonth.includes("-")) {
      // 202608 のような場合
      yearMonth = `${yearMonth.substring(0, 4)}-${yearMonth.substring(4, 6)}`;
    }
    
    return {
      storeName: getVal(idxStore)?.trim() || "",
      yearMonth,
      sales: parseNum(getVal(idxSales)),
      profit: parseNum(getVal(idxProfit)),
      expenses: {
        royalty: parseNum(getVal(idxRoyalty)),
        personnel: parseNum(getVal(idxPersonnel)),
        purchases: parseNum(getVal(idxPurchases)),
        rent: parseNum(getVal(idxRent)),
        utilities: parseNum(getVal(idxUtilities)),
        communications: parseNum(getVal(idxCommunications)),
        advertising: parseNum(getVal(idxAdvertising)),
        insurance: parseNum(getVal(idxInsurance)),
        fees: parseNum(getVal(idxFees)),
        miscellaneous: parseNum(getVal(idxMiscellaneous)),
      },
      raw: row
    };
  });
};

// 縦持ち(L-MARK型)フォーマット用のマッピング処理
// 想定構造: 行が各項目、列が各月 (例: 1列目=項目名, 2列目以降=2026/01, 2026/02...)
export const mapVerticalLMarkCsv = (lines: string[][]): ParsedCsvRow[] => {
  if (lines.length < 2) return [];

  // ヘッダー行(1行目)から年月(列)を特定
  // 1列目は空白または「項目」などで、2列目以降が年月と想定
  const headers = lines[0].map(h => h.trim());
  const monthCols: { colIndex: number, yearMonth: string }[] = [];

  for (let i = 1; i < headers.length; i++) {
    let yearMonth = headers[i];
    if (!yearMonth) continue;
    
    // 年月フォーマット変換 (2026年1月 -> 2026-01, 2026/1 -> 2026-01)
    yearMonth = yearMonth.replace("年", "-").replace("月", "");
    if (yearMonth.includes("/")) {
      const parts = yearMonth.split("/");
      if (parts.length >= 2) {
        yearMonth = `${parts[0]}-${parts[1].padStart(2, '0')}`;
      }
    } else if (yearMonth.includes("-")) {
      const parts = yearMonth.split("-");
      if (parts.length >= 2) {
        yearMonth = `${parts[0]}-${parts[1].padStart(2, '0')}`;
      }
    }
    monthCols.push({ colIndex: i, yearMonth });
  }

  // 行のインデックスを特定
  const rowIndex = (name: string) => lines.findIndex(r => r.length > 0 && r[0].includes(name));

  const idxSales = rowIndex("売上");
  const idxProfit = rowIndex("営業利益");
  
  // 経費詳細
  const idxRoyalty = rowIndex("ロイヤリティ");
  const idxPersonnel = rowIndex("人件費");
  const idxPurchases = rowIndex("仕入れ");
  const idxRent = rowIndex("家賃");
  const idxUtilities = rowIndex("水道光熱費");
  const idxCommunications = rowIndex("通信費");
  const idxAdvertising = rowIndex("広告宣伝費");
  const idxInsurance = rowIndex("損害保険料");
  const idxFees = rowIndex("支払手数料");
  const idxMiscellaneous = rowIndex("雑費");

  if (idxSales === -1 || idxProfit === -1) {
    throw new Error("必須項目（売上、営業利益）の行が見つかりません。");
  }

  const parseNum = (val: string | undefined) => {
    if (!val) return 0;
    const clean = val.replace(/[^0-9.-]/g, '');
    return parseInt(clean, 10) || 0;
  };

  const results: ParsedCsvRow[] = [];

  for (const monthCol of monthCols) {
    const colIdx = monthCol.colIndex;
    const getVal = (rIdx: number) => rIdx !== -1 && lines[rIdx].length > colIdx ? lines[rIdx][colIdx] : undefined;

    results.push({
      storeName: "", // 縦持ちの場合、店舗名はファイルから特定できないか、特定のセルにある。今回は空にしてUIで補完する
      yearMonth: monthCol.yearMonth,
      sales: parseNum(getVal(idxSales)),
      profit: parseNum(getVal(idxProfit)),
      expenses: {
        royalty: parseNum(getVal(idxRoyalty)),
        personnel: parseNum(getVal(idxPersonnel)),
        purchases: parseNum(getVal(idxPurchases)),
        rent: parseNum(getVal(idxRent)),
        utilities: parseNum(getVal(idxUtilities)),
        communications: parseNum(getVal(idxCommunications)),
        advertising: parseNum(getVal(idxAdvertising)),
        insurance: parseNum(getVal(idxInsurance)),
        fees: parseNum(getVal(idxFees)),
        miscellaneous: parseNum(getVal(idxMiscellaneous)),
      },
      raw: lines // 生データとして全体を持たせるか、その月のデータだけにするか
    });
  }

  return results;
};

// CSVフォーマットの判定とパース
export const parseLMarkCsv = (lines: string[][]): ParsedCsvRow[] => {
  if (lines.length < 2) return [];

  // 1行目の1列目が「店舗名」や「対象年月」を含んでいれば横持ち、
  // それ以外（たとえば2列目が「xxxx年xx月」など）であれば縦持ちと判定する簡易ロジック
  const headers = lines[0].map(h => h.trim());
  const isHorizontal = headers.some(h => h.includes("店舗名") || h.includes("対象年月"));

  if (isHorizontal) {
    return mapLMarkCsv(lines);
  } else {
    return mapVerticalLMarkCsv(lines);
  }
};
