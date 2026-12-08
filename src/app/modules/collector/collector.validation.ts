import { z } from "zod";

const createCollectorSchema = z.object({
	body: z.object({
		email: z.string().trim().email("Enter a valid email"),
		password: z.string().min(6, "Password must be at least 6 characters"),
		firstName: z.string().trim().min(1, "Enter a first name").max(50),
		lastName: z.string().trim().min(1, "Enter a last name").max(50),
		phone: z
			.string()
			.trim()
			.regex(/^\+?[0-9\s-]{6,20}$/, "Enter a valid phone number"),
		zoneId: z.string().trim().min(1, "Choose a service zone"),
	}),
});

const updateAvailabilitySchema = z.object({
	body: z.object({
		isAvailable: z.boolean(),
	}),
});

const markCollectedSchema = z.object({
	body: z.object({
		actualWeight: z.number({ message: "actualWeight is required" }).positive(),
		notes: z.string().trim().max(500).optional(),
		photoUrls: z
			.array(z.url())
			.min(1, "Add at least one proof photo")
			.max(3, "Up to 3 photos"),
	}),
});

export const CollectorValidation = {
	createCollectorSchema,
	updateAvailabilitySchema,
	markCollectedSchema,
};
