function getDayDifference(value) {
  if (typeof value !== "string" || !/^\d{4}-\d{2}-\d{2}$/.test(value)) {
    return null;
  }

  const [year, month, day] = value.split("-").map(Number);
  const dueDate = new Date(year, month - 1, day);

  if (
    dueDate.getFullYear() !== year ||
    dueDate.getMonth() !== month - 1 ||
    dueDate.getDate() !== day
  ) {
    return null;
  }

  const now = new Date();
  const today = new Date(now.getFullYear(), now.getMonth(), now.getDate());

  return Math.round((dueDate.getTime() - today.getTime()) / 86400000);
}

export function buildTaskNotifications(tasks) {
  const notifications = [];

  tasks.forEach(task => {
    if (task.status === "completed") return;

    const difference = getDayDifference(task.dueDate);

    if (difference === null) return;

    if (difference < 0) {
      notifications.push({
        type: "overdue",
        title: "Overdue",
        message: `${task.title} is overdue.`,
        order: difference
      });
    } else if (difference === 0) {
      notifications.push({
        type: "today",
        title: "Due today",
        message: `${task.title} is due today.`,
        order: 0
      });
    } else if (difference <= 3) {
      notifications.push({
        type: "upcoming",
        title: "Upcoming",
        message: `${task.title} is due in ${difference} ${
          difference === 1 ? "day" : "days"
        }.`,
        order: difference
      });
    }
  });

  return notifications.sort((a, b) => a.order - b.order);
}
