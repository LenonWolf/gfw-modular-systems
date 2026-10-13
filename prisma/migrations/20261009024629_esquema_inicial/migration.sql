/*
  Warnings:

  - You are about to drop the `PruebaConexion` table. If the table is not empty, all the data it contains will be lost.

*/
-- DropTable
DROP TABLE "PruebaConexion";

-- CreateTable
CREATE TABLE "Empresa" (
    "idEmp" UUID NOT NULL,
    "razonSocial" TEXT NOT NULL,
    "correoEmp" TEXT NOT NULL,
    "rfc" TEXT,
    "giro" TEXT,
    "estadoEmp" TEXT,
    "municipioEmp" TEXT,
    "logo" TEXT,
    "estatusEmp" TEXT,
    "fechaRegistro" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "Empresa_pkey" PRIMARY KEY ("idEmp")
);

-- CreateTable
CREATE TABLE "Administrador" (
    "idAdmin" UUID NOT NULL,
    "idEmp" UUID NOT NULL,
    "nombreAdmin" TEXT NOT NULL,
    "contraseniaAdmin" TEXT NOT NULL,
    "correoAdmin" TEXT NOT NULL,
    "rolAdmin" TEXT,
    "esEncargado" BOOLEAN NOT NULL DEFAULT false,
    "secretoMFA" TEXT,

    CONSTRAINT "Administrador_pkey" PRIMARY KEY ("idAdmin")
);

-- CreateTable
CREATE TABLE "Bitacora" (
    "idBit" UUID NOT NULL,
    "idEmp" UUID NOT NULL,
    "idAdmin" UUID NOT NULL,
    "historialBit" TEXT,
    "accionBit" TEXT NOT NULL,
    "fechaBit" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "entidadAfectada" TEXT,

    CONSTRAINT "Bitacora_pkey" PRIMARY KEY ("idBit")
);

-- CreateTable
CREATE TABLE "Visitante" (
    "idVisit" UUID NOT NULL,
    "idEmp" UUID NOT NULL,
    "nombreVisit" TEXT NOT NULL,
    "contraseniaVisit" TEXT NOT NULL,
    "correoVisit" TEXT NOT NULL,
    "activo" BOOLEAN NOT NULL DEFAULT true,

    CONSTRAINT "Visitante_pkey" PRIMARY KEY ("idVisit")
);

-- CreateTable
CREATE TABLE "Mapa" (
    "idMapa" UUID NOT NULL,
    "idEmp" UUID NOT NULL,
    "imagenMapa" TEXT NOT NULL,
    "nombreArea" TEXT NOT NULL,
    "tipoFigura" TEXT NOT NULL,
    "colorFigura" TEXT,
    "coordenadas" TEXT NOT NULL,
    "infoArea" TEXT,

    CONSTRAINT "Mapa_pkey" PRIMARY KEY ("idMapa")
);

-- CreateIndex
CREATE UNIQUE INDEX "Empresa_correoEmp_key" ON "Empresa"("correoEmp");

-- CreateIndex
CREATE UNIQUE INDEX "Administrador_correoAdmin_key" ON "Administrador"("correoAdmin");

-- CreateIndex
CREATE UNIQUE INDEX "Visitante_correoVisit_key" ON "Visitante"("correoVisit");

-- AddForeignKey
ALTER TABLE "Administrador" ADD CONSTRAINT "Administrador_idEmp_fkey" FOREIGN KEY ("idEmp") REFERENCES "Empresa"("idEmp") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Bitacora" ADD CONSTRAINT "Bitacora_idEmp_fkey" FOREIGN KEY ("idEmp") REFERENCES "Empresa"("idEmp") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Bitacora" ADD CONSTRAINT "Bitacora_idAdmin_fkey" FOREIGN KEY ("idAdmin") REFERENCES "Administrador"("idAdmin") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Visitante" ADD CONSTRAINT "Visitante_idEmp_fkey" FOREIGN KEY ("idEmp") REFERENCES "Empresa"("idEmp") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Mapa" ADD CONSTRAINT "Mapa_idEmp_fkey" FOREIGN KEY ("idEmp") REFERENCES "Empresa"("idEmp") ON DELETE CASCADE ON UPDATE CASCADE;
