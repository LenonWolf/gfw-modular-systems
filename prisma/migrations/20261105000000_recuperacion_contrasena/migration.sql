-- AlterTable
ALTER TABLE "Administrador" ADD COLUMN     "credencialesActualizadasEn" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP;

-- CreateTable
CREATE TABLE "RecuperacionContrasenia" (
    "idRec" UUID NOT NULL,
    "idAdmin" UUID NOT NULL,
    "idFlujo" TEXT NOT NULL,
    "codigoHash" TEXT NOT NULL,
    "expiraEn" TIMESTAMP(3) NOT NULL,
    "intentos" INTEGER NOT NULL DEFAULT 0,
    "ultimoEnvio" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "tokenHash" TEXT,
    "tokenExpiraEn" TIMESTAMP(3),
    "usadoEn" TIMESTAMP(3),
    "creadoEn" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "RecuperacionContrasenia_pkey" PRIMARY KEY ("idRec")
);

-- CreateTable
CREATE TABLE "LimiteTasa" (
    "clave" TEXT NOT NULL,
    "ventana" TIMESTAMP(3) NOT NULL,
    "conteo" INTEGER NOT NULL DEFAULT 0,

    CONSTRAINT "LimiteTasa_pkey" PRIMARY KEY ("clave","ventana")
);

-- CreateIndex
CREATE UNIQUE INDEX "RecuperacionContrasenia_idFlujo_key" ON "RecuperacionContrasenia"("idFlujo");

-- CreateIndex
CREATE UNIQUE INDEX "RecuperacionContrasenia_tokenHash_key" ON "RecuperacionContrasenia"("tokenHash");

-- CreateIndex
CREATE INDEX "RecuperacionContrasenia_idAdmin_creadoEn_idx" ON "RecuperacionContrasenia"("idAdmin", "creadoEn");

-- AddForeignKey
ALTER TABLE "RecuperacionContrasenia" ADD CONSTRAINT "RecuperacionContrasenia_idAdmin_fkey" FOREIGN KEY ("idAdmin") REFERENCES "Administrador"("idAdmin") ON DELETE CASCADE ON UPDATE CASCADE;

