export type PumpCommand = {
    state: "on" | "off";
    sentAt: string;
    durationSeconds?: number;
};

export function isPumpCommand(value: unknown): value is PumpCommand {
    if (typeof value !== "object" || value === null) return false;
    const candidate = value as Record<string, unknown>;
    return (
        (candidate.state === "on" || candidate.state === "off") &&
        typeof candidate.sentAt === "string" &&
        !Number.isNaN(new Date(candidate.sentAt).getTime()) &&
        (candidate.durationSeconds === undefined ||
            (typeof candidate.durationSeconds === "number" &&
                Number.isInteger(candidate.durationSeconds) &&
                candidate.durationSeconds >= 1 &&
                candidate.durationSeconds <= 86400))
    );
}

export function isPumpActive(command: PumpCommand | null, now: number): boolean {
    if (!command || command.state === "off") return false;
    if (command.durationSeconds === undefined) return true;

    const stopsAt = new Date(command.sentAt).getTime() + command.durationSeconds * 1000;
    return now < stopsAt;
}
