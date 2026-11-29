import prisma from "../../lib/prisma";
import AppError from "../../errors/AppError";

type ZonePayload = {
  name: string;
  city: string;
  latitude?: number | null;
  longitude?: number | null;
};

const pickZoneFields = (p: Partial<ZonePayload>) => ({
  ...(p.name !== undefined ? { name: p.name } : {}),
  ...(p.city !== undefined ? { city: p.city } : {}),
  ...(p.latitude !== undefined ? { latitude: p.latitude } : {}),
  ...(p.longitude !== undefined ? { longitude: p.longitude } : {}),
});

const createZone = async (payload: ZonePayload) => {
  const result = await prisma.serviceZone.create({
    data: { ...pickZoneFields(payload), name: payload.name, city: payload.city },
  });
  return result;
};

const getAllZones = async () => {
  const result = await prisma.serviceZone.findMany({
    where: {
      isDeleted: false,
    },
  });
  return result;
};

const getZoneById = async (id: string) => {
  const result = await prisma.serviceZone.findUnique({
    where: { id, isDeleted: false },
  });
  if (!result) {
    throw new AppError(404, "Service Zone not found!");
  }
  return result;
};

const updateZone = async (id: string, payload: Partial<ZonePayload>) => {
  await getZoneById(id);

  const result = await prisma.serviceZone.update({
    where: { id },
    data: pickZoneFields(payload),
  });
  return result;
};

const deleteZone = async (id: string) => {
  await getZoneById(id);

  const result = await prisma.serviceZone.update({
    where: { id },
    data: { isDeleted: true },
  });
  return result;
};

export const ZoneService = {
  createZone,
  getAllZones,
  getZoneById,
  updateZone,
  deleteZone,
};
