export const parseLocalDate = (dateString: string): Date => {
  const parts = dateString.split('-').map(Number);
  if (parts.length === 3 && !parts.some(Number.isNaN)) {
    return new Date(parts[0], parts[1] - 1, parts[2]);
  }
  return new Date(dateString);
};

export const toLocalDateString = (date: Date): string => {
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, '0');
  const day = String(date.getDate()).padStart(2, '0');
  return `${year}-${month}-${day}`;
};

export const formatDate = (dateString: string): string => {
  if (!dateString) return '';
  const date = parseLocalDate(dateString);
  return date.toLocaleDateString('en-US', {
    weekday: 'short',
    month: 'short',
    day: 'numeric',
  });
};

export const formatShortSessionDate = (dateString: string): string => {
  if (!dateString) return '';
  const date = parseLocalDate(dateString);
  const currentYear = new Date().getFullYear();
  if (date.getFullYear() !== currentYear) {
    return date.toLocaleDateString('en-US', {
      month: 'short',
      day: 'numeric',
      year: 'numeric',
    });
  }
  return date.toLocaleDateString('en-US', {
    month: 'short',
    day: 'numeric',
  });
};

export const formatFriendlyDate = (dateString: string): string => {
  if (!dateString) return '';
  const date = parseLocalDate(dateString);
  const month = date.toLocaleDateString('en-US', { month: 'long' });
  const day = date.getDate();
  const mod100 = day % 100;
  let suffix = 'th';
  if (mod100 < 11 || mod100 > 13) {
    if (day % 10 === 1) suffix = 'st';
    else if (day % 10 === 2) suffix = 'nd';
    else if (day % 10 === 3) suffix = 'rd';
  }
  return `${month} ${day}${suffix}`;
};

export const getTodayDateString = (): string => {
  return toLocalDateString(new Date());
};

export const addDays = (dateString: string, delta: number): string => {
  const d = parseLocalDate(dateString);
  d.setDate(d.getDate() + delta);
  return toLocalDateString(d);
};

export const isDateInRange = (dateString: string, from: string, to: string): boolean => {
  return dateString >= from && dateString <= to;
};

export interface WeekDayItem {
  dateString: string;
  dayNumber: number;
  weekdayShort: string;
  isToday: boolean;
  isPast: boolean;
  isFuture: boolean;
}

export const getWeekDates = (anchorDateString: string): WeekDayItem[] => {
  const anchor = parseLocalDate(anchorDateString);
  const todayStr = getTodayDateString();
  // Monday-first week: Mon=0 .. Sun=6
  const day = anchor.getDay();
  const diffToMon = day === 0 ? -6 : 1 - day;
  const monday = new Date(anchor);
  monday.setDate(anchor.getDate() + diffToMon);

  const weekdayLabels = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];
  const items: WeekDayItem[] = [];
  for (let i = 0; i < 7; i++) {
    const d = new Date(monday);
    d.setDate(monday.getDate() + i);
    const ds = toLocalDateString(d);
    items.push({
      dateString: ds,
      dayNumber: d.getDate(),
      weekdayShort: weekdayLabels[d.getDay()],
      isToday: ds === todayStr,
      isPast: ds < todayStr,
      isFuture: ds > todayStr,
    });
  }
  return items;
};

export interface MonthGridDay {
  dateString: string;
  dayNumber: number;
  isCurrentMonth: boolean;
  isToday: boolean;
  dayOfWeek: number;
}

export const generateMonthGrid = (year: number, month: number): MonthGridDay[] => {
  const firstDayOfMonth = new Date(year, month - 1, 1);
  const lastDayOfMonth = new Date(year, month, 0);

  const startDayOfWeek = firstDayOfMonth.getDay(); // 0 = Sun
  const totalDays = lastDayOfMonth.getDate();

  const days: MonthGridDay[] = [];
  const todayStr = getTodayDateString();

  // Days from previous month to align grid
  const prevMonthLastDay = new Date(year, month - 1, 0).getDate();
  for (let i = startDayOfWeek - 1; i >= 0; i--) {
    const dayNum = prevMonthLastDay - i;
    const prevMonth = month === 1 ? 12 : month - 1;
    const prevYear = month === 1 ? year - 1 : year;
    const dateStr = `${prevYear}-${String(prevMonth).padStart(2, '0')}-${String(dayNum).padStart(2, '0')}`;
    days.push({
      dateString: dateStr,
      dayNumber: dayNum,
      isCurrentMonth: false,
      isToday: dateStr === todayStr,
      dayOfWeek: (startDayOfWeek - 1 - i) % 7,
    });
  }

  // Days of current month
  for (let day = 1; day <= totalDays; day++) {
    const dateStr = `${year}-${String(month).padStart(2, '0')}-${String(day).padStart(2, '0')}`;
    const dateObj = new Date(year, month - 1, day);
    days.push({
      dateString: dateStr,
      dayNumber: day,
      isCurrentMonth: true,
      isToday: dateStr === todayStr,
      dayOfWeek: dateObj.getDay(),
    });
  }

  // Days from next month to fill remaining 42 cells (6 rows * 7 cols)
  const remainingCells = 42 - days.length;
  for (let day = 1; day <= remainingCells; day++) {
    const nextMonth = month === 12 ? 1 : month + 1;
    const nextYear = month === 12 ? year + 1 : year;
    const dateStr = `${nextYear}-${String(nextMonth).padStart(2, '0')}-${String(day).padStart(2, '0')}`;
    days.push({
      dateString: dateStr,
      dayNumber: day,
      isCurrentMonth: false,
      isToday: dateStr === todayStr,
      dayOfWeek: days.length % 7,
    });
  }

  return days;
};
