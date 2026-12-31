'use strict';
// 靜態資料用傳統 script 載入。從磁碟雙擊開啟與子目錄網址使用相同相對路徑。
const CJ = (() => {
  const data = new Map(), jobs = new Map();
  return {
    put(key,value) { data.set(key,value); },
    get(key) { return data.get(key); },
    load(key) {
      if (data.has(key)) return Promise.resolve(data.get(key));
      if (jobs.has(key)) return jobs.get(key);
      if (!/^[a-z-]+$/.test(key)) return Promise.reject(new Error('未知資料包'));
      const request = new Promise((resolve,reject) => {
        const script = document.createElement('script');
        const version = data.get('core')?.versions?.[key];
        script.src = 'data/' + key + '.js' + (version?'?v='+version:'');
        const fail = () => {jobs.delete(key);reject(new Error('未能讀取資料檔「'+key+'」。請檢查本地資料夾是否完整。'));};
        script.onerror = fail;
        script.onload = () => {if (data.has(key)) resolve(data.get(key));else fail();};
        document.head.append(script);
      });
      jobs.set(key,request);
      return request;
    }
  };
})();
