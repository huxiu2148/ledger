# 記帳

手機記帳和信用卡回饋頁面，放在 GitHub Pages。

- 這個 repo 只有程式，沒有任何帳務資料。
- 資料存在擁有者自己的 Firebase（Firestore 和 Realtime Database），由安全規則限制只有擁有者的帳號能讀寫。
- iOS 捷徑只能往 Realtime Database 的 inbox 新增紀錄，不能讀也不能刪；頁面打開時會把 inbox 的紀錄記進帳裡。
