/* ============================================================
   ✏️ 여러 기기 동기화 설정 (깃허브 비공개 저장소에 기록 저장)
   ============================================================ */
window.SYNC_CONFIG = {
  owner: "areum0101",      // 깃허브 아이디
  repo: "workout-data",    // 기록을 저장할 "비공개" 저장소 이름
  path: "data.json",       // 그 저장소 안의 파일 이름
};

/* 사이트에서 처음 연결하면 나오는 "잠긴 열쇠"를 여기 붙여넣어요.
   PIN 으로 잠겨 있어서 공개돼도 괜찮아요. 비어 있으면 기기마다 처음 연결을 해야 해요. */
window.LOCKED_KEY = "eyJ2IjoxLCJuIjo2MDAwMDAsInMiOiJlLzFJYWVUWFZ6WVQvQ2ZjenQrb1V3PT0iLCJpIjoiQk5VdjJSWnpVVGtHcXNwUyIsImMiOiJld3VLL1A2Rk02MVhqL1M3ME9DTXM2cjdzN0hTN01qUlM3enB3YkxLMXFZbnBrY1pmZ3E4TE0yaXVhQnFKTFNjWkFFMk96VzNyS0R4SU1HQVNiUUdyMklianlRQzd2bHkzSWVTNlhJcnk0KzloeHplOCtIalJLN0ZNMkZ2L0VSSlRPeVNkaE5hQUUxdCtETXhmUT09In0=";
