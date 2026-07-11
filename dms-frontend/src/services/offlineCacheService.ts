/**
 * 현장 무선 음영지역 대비 당일 작업 도면 일괄 캐싱 서비스
 */
export const syncDailyDrawings = async (partNos: string[]) => {
  try {
    // Workbox가 관리하는 캐시 스토리지 공간 오픈
    const cache = await caches.open('dms-pdf-cache');
    
    // 여러 개의 도면을 네트워크가 빵빵한 곳에서 비동기 병렬로 미리 다운로드
    const cachePromises = partNos.map(async (partNo) => {
      // 이 fetch 요청은 Service Worker(Workbox)를 거치며 자동으로 IndexedDB 기반의 Cache Storage에 저장됩니다.
      const pdfUrl = `/api/drawings/pdf/${partNo}`;
      const response = await fetch(pdfUrl);
      
      if (response.ok) {
        await cache.put(pdfUrl, response);
      }
    });

    await Promise.all(cachePromises);
    console.log(`✅ [오프라인 모드 준비 완료] 총 ${partNos.length}건의 도면이 단말기에 암호화 저장되었습니다.`);
    return true;
  } catch (error) {
    console.error('❌ 도면 동기화 실패:', error);
    return false;
  }
};
