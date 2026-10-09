-- CreateTable
CREATE TABLE "PruebaConexion" (
    "id" UUID NOT NULL DEFAULT gen_random_uuid(),
    "mensaje" TEXT NOT NULL,
    "creadoEn" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "PruebaConexion_pkey" PRIMARY KEY ("id")
);
