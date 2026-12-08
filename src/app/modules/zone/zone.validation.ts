import { z } from "zod";

const latitude = z.number().min(-90).max(90).nullable().optional();
const longitude = z.number().min(-180).max(180).nullable().optional();

// A zone centre is a pair: send both numbers, both null, or neither.
const centreIsPaired = (b: {
	latitude?: number | null;
	longitude?: number | null;
}) =>
	b.latitude === undefined
		? b.longitude === undefined
		: b.latitude === null
			? b.longitude === null
			: typeof b.longitude === "number";

const centrePairMessage = {
	message: "Send latitude and longitude together, or clear both",
	path: ["latitude"],
};

const createZoneSchema = z.object({
	body: z
		.object({
			name: z.string({ message: "Zone name is required" }),
			city: z.string({ message: "City is required" }),
			latitude,
			longitude,
		})
		.refine(centreIsPaired, centrePairMessage),
});

const updateZoneSchema = z.object({
	body: z
		.object({
			name: z.string().optional(),
			city: z.string().optional(),
			latitude,
			longitude,
		})
		.refine(centreIsPaired, centrePairMessage),
});

export const ZoneValidation = {
	createZoneSchema,
	updateZoneSchema,
};
