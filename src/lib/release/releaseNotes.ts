/**
 * 배포 시 `package.json`의 version과 동일하게 맞출 것 (svelte.config.js kit.version.name과 일치).
 * 릴리즈마다 이 파일과 package.json 버전을 같은 PR/커밋에서 갱신한다.
 */

/** 릴리즈 노트 한 세트의 형태 */
export interface ReleaseNote {
  version: string;
  title: string;
  updatedAt: string;
  /** 신규 기능 (Modal에서 「신규 기능」 섹션). detail이 있으면 summary 아래 하위 bullets로 표시 */
  features: { summary: string; detail?: string[] }[];
  /** 수정·버그픽스 등 bullet (Modal에서 「수정 사항」 섹션) */
  fixes: string[];
}

/** 현재 빌드에 포함된 릴리즈 요약 (정적 데이터) */
export const currentReleaseNotes: ReleaseNote = {
  version: "1.8.0",
  title: "빠른 등록과 하루 진행률",
  updatedAt: "2026-12-26",
  features: [
    { summary: "제목을 바로 등록하거나 문서와 펜 아이콘을 눌러 자세히 작성할 수 있어요." },
    { summary: "하루 달성률과 남은 할 일 수를 확인하고, 마지막 할 일을 마치면 축하 효과가 나타나요." },
    { summary: "마감까지 남은 시간과 지난 시간을 표시하고 마감 임박순 정렬을 추가했어요." },
    { summary: "카드에서 체크리스트 진행률을 보고, 미리보기에서 완료한 항목을 취소선으로 구분할 수 있어요." },
    { summary: "날짜 이동 후 5초 동안 실행을 취소할 수 있어요." }
  ],
  fixes: ["등록·수정 화면의 미리보기에서도 체크리스트를 직접 체크하거나 해제할 수 있어요."]
};
