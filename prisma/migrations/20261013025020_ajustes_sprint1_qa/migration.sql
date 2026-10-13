/*
  Warnings:

  - The `rolAdmin` column on the `Administrador` table would be dropped and recreated. This will lead to data loss if there is data in the column.
  - The `estatusEmp` column on the `Empresa` table would be dropped and recreated. This will lead to data loss if there is data in the column.

*/
-- CreateEnum
CREATE TYPE "EstatusEmpresa" AS ENUM ('ACTIVO', 'INACTIVO', 'SUSPENDIDO');

-- CreateEnum
CREATE TYPE "RolAdmin" AS ENUM ('SUPERADMIN', 'ADMIN_EMPRESA', 'OPERADOR');

-- DropForeignKey
ALTER TABLE "Bitacora" DROP CONSTRAINT "Bitacora_idAdmin_fkey";

-- DropForeignKey
ALTER TABLE "Bitacora" DROP CONSTRAINT "Bitacora_idEmp_fkey";

-- AlterTable
ALTER TABLE "Administrador" ADD COLUMN     "bloqueadoHasta" TIMESTAMP(3),
ADD COLUMN     "intentosFallidos" INTEGER NOT NULL DEFAULT 0,
DROP COLUMN "rolAdmin",
ADD COLUMN     "rolAdmin" "RolAdmin" NOT NULL DEFAULT 'ADMIN_EMPRESA';

-- AlterTable
ALTER TABLE "Empresa" DROP COLUMN "estatusEmp",
ADD COLUMN     "estatusEmp" "EstatusEmpresa" NOT NULL DEFAULT 'ACTIVO';

-- AddForeignKey
ALTER TABLE "Bitacora" ADD CONSTRAINT "Bitacora_idEmp_fkey" FOREIGN KEY ("idEmp") REFERENCES "Empresa"("idEmp") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Bitacora" ADD CONSTRAINT "Bitacora_idAdmin_fkey" FOREIGN KEY ("idAdmin") REFERENCES "Administrador"("idAdmin") ON DELETE RESTRICT ON UPDATE CASCADE;
