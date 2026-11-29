import { z } from "zod";

const latitude = z.number().min(-90).max(90).nullable().optional();
const longitude = z.number().min(-180).max(180).nullable().optional();

const createZoneSchema = z.object({
  body: z.object({
    name: z.string({ message: "Zone name is required" }),
    city: z.string({ message: "City is required" }),
    latitude,
    longitude,
  }),
});

const updateZoneSchema = z.object({
  body: z.object({
    name: z.string().optional(),
    city: z.string().optional(),
    latitude,
    longitude,
  }),
});

export const ZoneValidation = {
  createZoneSchema,
  updateZoneSchema,
};
