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
  version: "1.7.1",
  title: "할 일 삭제 버튼 동작 수정",
  updatedAt: "2026-12-04",
  features: [],
  fixes: [
    "삭제 확인의 취소·삭제 확정 버튼을 눌렀을 때 미리보기가 열리는 문제를 수정했어요.",
    "삭제 확인 중에는 카드 미리보기를 열지 않으며, 취소 후에는 다시 이용할 수 있어요."
  ]
};
