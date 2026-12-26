import { expect, it } from 'vitest';
import { deadline } from './daily';
import { getTaskProgress, renderMarkdownTaskList } from './markdownTaskList';
import { sortTodos } from '$lib/utils/sort';
import type { Todo } from '$lib/types/todo';

const noon = new Date(2026, 11, 26, 12);
const todo: Todo = {
	id: 'test', user_id: 'guest', title: '점심', content: null,
	is_completed: false, priority: 'low', created_at: noon.toISOString(),
	due_date: noon.toISOString(), due_time: '12:00'
};

it.each([
	['11:59', 'late', '마감 1분 지남'],
	['12:00', 'soon', '지금 마감'],
	['13:00', 'soon', '1시간 남음'],
	['13:01', 'later', '1시간 1분 남음']
])('정오 기준 %s 상태', (due_time, state, label) => {
	expect(deadline({ ...todo, due_time }, noon.getTime())).toEqual({ state, label });
});

it('완료되거나 시각을 지정하지 않은 경우 남은 시간을 숨긴다', () => {
	expect(deadline({ ...todo, is_completed: true }, noon.getTime())).toBeNull();
	expect(deadline({ ...todo, due_time: null }, noon.getTime())).toBeNull();
});

it('마감 시각이 없으면 마지막에 배치한다', () => {
	const later = { ...todo, due_time: '15:00:00' };
	const unset = { ...todo, due_time: null };
	expect(sortTodos([unset, later, todo], 'deadline')).toEqual([todo, later, unset]);
});

it('코드 블록을 제외하고 미리보기 체크 항목을 집계한다', () => {
	expect(getTaskProgress('- [X] 완료\n- [ ] 대기\n\n~~~\n- [ ] 예시\n~~~')).toEqual({ done: 1, total: 2 });
	expect(getTaskProgress('[링크](https://example.com)')).toBeNull();
});

it('완료된 부모의 강조 텍스트에만 취소선을 적용하고 하위 항목은 분리한다', () => {
	const html = renderMarkdownTaskList('- [x] **준비**\n  - [ ] 우유\n  - [x] 달걀', false);
	const preview = document.createElement('div');
	preview.innerHTML = html;
	expect(Array.from(preview.querySelectorAll('s'), (node) => node.textContent?.trim())).toEqual(['준비', '달걀']);
	expect(preview.querySelector('s strong')?.textContent).toBe('준비');
});
