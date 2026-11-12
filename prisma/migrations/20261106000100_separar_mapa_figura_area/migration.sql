-- CreateEnum
CREATE TYPE "TipoFigura" AS ENUM ('LINEA', 'CUADRADO', 'TRIANGULO', 'POLIGONO');

-- AlterTable
ALTER TABLE "Mapa" DROP COLUMN "colorFigura",
DROP COLUMN "coordenadas",
DROP COLUMN "infoArea",
DROP COLUMN "nombreArea",
DROP COLUMN "tipoFigura",
ADD COLUMN     "alto" INTEGER NOT NULL DEFAULT 600,
ADD COLUMN     "ancho" INTEGER NOT NULL DEFAULT 900,
ADD COLUMN     "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
ADD COLUMN     "nombre" TEXT NOT NULL,
ADD COLUMN     "updatedAt" TIMESTAMP(3) NOT NULL,
ADD COLUMN     "version" INTEGER NOT NULL DEFAULT 1,
ALTER COLUMN "imagenMapa" DROP NOT NULL;

-- CreateTable
CREATE TABLE "Figura" (
    "idFigura" UUID NOT NULL,
    "idMapa" UUID NOT NULL,
    "tipo" "TipoFigura" NOT NULL,
    "color" TEXT,
    "rotacion" DOUBLE PRECISION NOT NULL DEFAULT 0,
    "vertices" JSONB NOT NULL,
    "orden" INTEGER NOT NULL DEFAULT 0,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "Figura_pkey" PRIMARY KEY ("idFigura")
);

-- CreateTable
CREATE TABLE "Area" (
    "idArea" UUID NOT NULL,
    "idFigura" UUID NOT NULL,
    "nombre" TEXT NOT NULL,
    "descripcion" TEXT NOT NULL DEFAULT '',
    "imagen" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "Area_pkey" PRIMARY KEY ("idArea")
);

-- CreateIndex
CREATE INDEX "Figura_idMapa_idx" ON "Figura"("idMapa");

-- CreateIndex
CREATE UNIQUE INDEX "Area_idFigura_key" ON "Area"("idFigura");

-- CreateIndex
CREATE INDEX "Mapa_idEmp_idx" ON "Mapa"("idEmp");

-- AddForeignKey
ALTER TABLE "Figura" ADD CONSTRAINT "Figura_idMapa_fkey" FOREIGN KEY ("idMapa") REFERENCES "Mapa"("idMapa") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Area" ADD CONSTRAINT "Area_idFigura_fkey" FOREIGN KEY ("idFigura") REFERENCES "Figura"("idFigura") ON DELETE CASCADE ON UPDATE CASCADE;

-- Habilitar protección para las tablas nuevas.
ALTER TABLE public."Figura" ENABLE ROW LEVEL SECURITY;
ALTER TABLE public."Area" ENABLE ROW LEVEL SECURITY;
