const mongoose = require('mongoose');
const WorkSchedule = require('../../models/WorkSchedule');
const Employee = require('../../models/Employee');
const User = require('../../models/User');
const Attendance = require('../../models/Attendance');
const { detectAndSyncUnjustifiedAbsences, recordHalfDayUnjustifiedAbsence } = require('../../utils/attendanceService');

afterEach(() => { jest.restoreAllMocks(); jest.useRealTimers(); });

test('skips an active employee without a linked account during absence synchronization', async () => {
  jest.useFakeTimers().setSystemTime(new Date('2026-12-01T17:00:00Z')); 
  jest.spyOn(WorkSchedule, 'getDefaultSchedule').mockResolvedValue({ workingDays: [1, 2, 3, 4, 5] });
  jest.spyOn(Employee, 'find').mockResolvedValue([{ _id: new mongoose.Types.ObjectId(), email: 'unlinked@example.test', statut: 'Actif' }]);
  jest.spyOn(User, 'findOne').mockResolvedValue(null);
  const findAttendance = jest.spyOn(Attendance, 'findOne');
  await expect(detectAndSyncUnjustifiedAbsences(new Date('2026-11-30T12:00:00Z'))).resolves.toBeUndefined();
  expect(findAttendance).not.toHaveBeenCalled();
});

test('does not create an absence record without an actual user', async () => {
  const findAttendance = jest.spyOn(Attendance, 'findOne');
  const result = await recordHalfDayUnjustifiedAbsence({ user: null, employee: { _id: new mongoose.Types.ObjectId() }, today: new Date(), session: 'morning' });
  expect(result).toBeNull();
  expect(findAttendance).not.toHaveBeenCalled();
});

test('requestBackgroundSync runs once per day key within the throttle window', async () => {
  const { requestBackgroundSync, resetBackgroundSyncState } = require('../../utils/attendanceService');
  resetBackgroundSyncState();
  const schedule = jest.spyOn(WorkSchedule, 'getDefaultSchedule').mockResolvedValue({ workingDays: [1, 2, 3, 4, 5] });
  jest.spyOn(Employee, 'find').mockResolvedValue([]);
  const monday = new Date('2026-11-30T12:00:00Z');

  const first = requestBackgroundSync(monday);
  const concurrent = requestBackgroundSync(monday);
  expect(concurrent).toBe(first);
  await first;
  await requestBackgroundSync(monday);

  expect(schedule).toHaveBeenCalledTimes(1);
});

test('requestBackgroundSync never rejects when synchronization fails', async () => {
  const { requestBackgroundSync, resetBackgroundSyncState } = require('../../utils/attendanceService');
  resetBackgroundSyncState();
  jest.spyOn(console, 'error').mockImplementation(() => {});
  jest.spyOn(WorkSchedule, 'getDefaultSchedule').mockRejectedValue(new Error('db down'));
  await expect(requestBackgroundSync(new Date('2026-11-30T12:00:00Z'))).resolves.toBeUndefined();
});
