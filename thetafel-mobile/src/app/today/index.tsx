// Phase 5 · Today tab landing.
// The real screen lives in `src/components/today/TodayScreen.tsx` so this
// route file stays thin. Loading / empty / error / offline / refresh are
// all owned by TodayScreen and its `useToday()` hook.

export { TodayScreen as default } from '@/components/today/TodayScreen';
