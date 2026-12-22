import type { SubmitFunction } from '$app/forms';

/** Für `use:enhance`: fragt vor dem Absenden nach. */
export function confirmFirst(message: string): SubmitFunction {
	return ({ cancel }) => {
		if (!confirm(message)) cancel();
	};
}
