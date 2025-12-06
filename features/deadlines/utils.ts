export function getDaysUntilDeadline(deadlineAt: Date): number {
    const today = new Date();
    today.setHours(0, 0, 0, 0);
    const deadline = new Date(deadlineAt);
    deadline.setHours(0, 0, 0, 0);
    return Math.ceil(
        (deadline.getTime() - today.getTime()) / (1000 * 60 * 60 * 24)
    );
}

export function getDeadlineUrgency(
    daysUntil: number
): "overdue" | "urgent" | "soon" | "normal" {
    if (daysUntil < 0) {
        return "overdue";
    }
    if (daysUntil <= 3) {
        return "urgent";
    }
    if (daysUntil <= 7) {
        return "soon";
    }
    return "normal";
}
