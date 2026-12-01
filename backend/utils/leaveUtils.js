
const calculateDays = (startDate, endDate) => {
  const start = new Date(startDate);
  const end = new Date(endDate);

  return Math.floor((end - start) / 86400000) + 1;
};

const isValidLeavePeriod = (startDate, endDate) => {
  const start = new Date(startDate);
  const end = new Date(endDate);

  return (
    !Number.isNaN(start.getTime()) &&
    !Number.isNaN(end.getTime()) &&
    end >= start
  );
};

module.exports = { calculateDays, isValidLeavePeriod };
