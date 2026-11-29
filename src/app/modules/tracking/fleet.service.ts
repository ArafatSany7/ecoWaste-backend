import type { RequestStatus } from "@prisma/client";
import prisma from "../../lib/prisma";
import { estimateEta, STALE_AFTER_MS } from "./tracking.utils";

const OPEN_STATUSES: RequestStatus[] = [
	"PENDING",
	"APPROVED",
	"ASSIGNED",
	"SCHEDULED",
	"EN_ROUTE",
	"COLLECTOR_ARRIVED",
	"IN_PROGRESS",
	"COLLECTED",
];

const JOB_PRIORITY: RequestStatus[] = [
	"EN_ROUTE",
	"COLLECTOR_ARRIVED",
	"IN_PROGRESS",
	"ASSIGNED",
	"SCHEDULED",
];

const ON_SITE_STATUSES: RequestStatus[] = [
	"EN_ROUTE",
	"COLLECTOR_ARRIVED",
	"IN_PROGRESS",
];

const POLL_FLEET_S = 10;
const MAX_REQUESTS = 500;

export type FleetState =
	| "ON_TRIP"
	| "AT_PICKUP"
	| "ASSIGNED"
	| "AVAILABLE"
	| "OFF_DUTY";

const toDestination = (r: {
	latitude: number | null;
	longitude: number | null;
}) =>
	r.latitude != null && r.longitude != null
		? { latitude: r.latitude, longitude: r.longitude }
		: null;

const getFleet = async () => {
	const [collectors, requests] = await Promise.all([
		prisma.collectorProfile.findMany({
			where: { user: { isDeleted: false, status: "ACTIVE" } },
			include: {
				serviceZone: { select: { id: true, name: true } },
				assignedRequests: {
					where: { isDeleted: false, status: { in: JOB_PRIORITY } },
					include: { category: { select: { name: true } } },
				},
			},
			orderBy: [{ firstName: "asc" }, { lastName: "asc" }],
		}),
		prisma.wasteRequest.findMany({
			where: { isDeleted: false, status: { in: OPEN_STATUSES } },
			include: {
				zone: { select: { id: true, name: true } },
				category: { select: { name: true } },
				citizen: { select: { firstName: true, lastName: true } },
				assignedCollector: { select: { firstName: true, lastName: true } },
			},
			orderBy: { createdAt: "desc" },
			take: MAX_REQUESTS,
		}),
	]);

	const now = Date.now();

	const fleet = collectors.map((c) => {
		const jobs = [...c.assignedRequests].sort(
			(a, b) =>
				JOB_PRIORITY.indexOf(a.status) - JOB_PRIORITY.indexOf(b.status) ||
				a.createdAt.getTime() - b.createdAt.getTime(),
		);
		const job = jobs[0] ?? null;

		let state: FleetState;
		if (job?.status === "EN_ROUTE") state = "ON_TRIP";
		else if (job && ON_SITE_STATUSES.includes(job.status)) state = "AT_PICKUP";
		else if (job) state = "ASSIGNED";
		else state = c.isAvailable ? "AVAILABLE" : "OFF_DUTY";

		const showLocation =
			job != null &&
			ON_SITE_STATUSES.includes(job.status) &&
			c.lastLatitude != null &&
			c.lastLongitude != null &&
			c.lastLocationAt != null;

		const location = showLocation
			? {
					latitude: c.lastLatitude as number,
					longitude: c.lastLongitude as number,
					heading: c.lastHeading,
					speed: c.lastSpeed,
					accuracy: c.lastAccuracy,
					updatedAt: c.lastLocationAt as Date,
					stale: now - (c.lastLocationAt as Date).getTime() > STALE_AFTER_MS,
				}
			: null;

		const destination = job ? toDestination(job) : null;
		const eta =
			location && destination && job?.status === "EN_ROUTE"
				? estimateEta(
						location.latitude,
						location.longitude,
						destination.latitude,
						destination.longitude,
					)
				: null;

		return {
			id: c.userId,
			firstName: c.firstName,
			lastName: c.lastName,
			phone: c.phone,
			isAvailable: c.isAvailable,
			zone: c.serviceZone,
			state,
			queue: jobs.length,
			activeJob: job
				? {
						id: job.id,
						status: job.status,
						address: job.address,
						category: job.category?.name ?? null,
						destination,
						tripStartedAt: job.tripStartedAt,
					}
				: null,
			location,
			eta,
		};
	});

	const count = (s: FleetState) => fleet.filter((c) => c.state === s).length;

	return {
		generatedAt: new Date(now),
		pollAfterSeconds: POLL_FLEET_S,
		summary: {
			collectors: fleet.length,
			onTrip: count("ON_TRIP"),
			atPickup: count("AT_PICKUP"),
			assigned: count("ASSIGNED"),
			available: count("AVAILABLE"),
			offDuty: count("OFF_DUTY"),
			pending: requests.filter(
				(r) => r.status === "PENDING" || r.status === "APPROVED",
			).length,
			toVerify: requests.filter((r) => r.status === "COLLECTED").length,
		},
		collectors: fleet,
		requests: requests.map((r) => ({
			id: r.id,
			status: r.status,
			address: r.address,
			destination: toDestination(r),
			createdAt: r.createdAt,
			zone: r.zone,
			category: r.category?.name ?? null,
			citizen: r.citizen
				? `${r.citizen.firstName} ${r.citizen.lastName}`.trim()
				: null,
			collectorId: r.assignedCollectorId,
			collector: r.assignedCollector
				? `${r.assignedCollector.firstName} ${r.assignedCollector.lastName}`.trim()
				: null,
		})),
	};
};

export const FleetService = { getFleet };
