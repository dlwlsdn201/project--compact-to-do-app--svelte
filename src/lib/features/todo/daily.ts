import { readable, writable } from 'svelte/store';
import type { Todo } from '$lib/types/todo';
import { getDueDateTime } from '$lib/utils/date';

export const TITLE_LIMIT = 70;
export const DEFAULT_PRIORITY = 'low';
export const UNDO_DURATION_MS = 5000;
const MINUTE_MS = 60_000;
const HOUR_MINUTES = 60;
const SOON_MINUTES = HOUR_MINUTES;

/** @returns 모든 카드가 공유하는 분 단위 현지 시각 */
export const minuteClock = readable(Date.now(), (set) => {
	let timer: ReturnType<typeof setTimeout>;
	const tick = () => {
		const now = Date.now();
		set(now);
		timer = setTimeout(tick, MINUTE_MS - now % MINUTE_MS);
	};
	tick();
	return () => clearTimeout(timer);
});

/** @returns 미완료 항목의 마감 상태와 상대 시각 */
export const deadline = (todo: Todo, now: number) => {
	const due = getDueDateTime(todo.due_date, todo.due_time);
	if (todo.is_completed || !due || !Number.isFinite(due.getTime())) return null;
	const delta = Math.ceil((due.getTime() - now) / MINUTE_MS);
	const hours = Math.floor(Math.abs(delta) / HOUR_MINUTES);
	const minutes = Math.abs(delta) % HOUR_MINUTES;
	const duration = [hours && `${hours}시간`, minutes && `${minutes}분`].filter(Boolean).join(' ');
	if (!delta) return { state: 'soon', label: '지금 마감' };
	if (delta < 0) return { state: 'late', label: `마감 ${duration} 지남` };
	return { state: delta <= SOON_MINUTES ? 'soon' : 'later', label: `${duration} 남음` };
};

export type MoveNotice = {
	id: string;
	original: Todo['due_date'];
	destination: 'today' | 'tomorrow';
};
export const moveNotice = writable<MoveNotice | string | null>(null);
