-- AlterTable
ALTER TABLE "Administrador" ADD COLUMN IF NOT EXISTS "cuentaActivada" BOOLEAN NOT NULL DEFAULT true;

-- CreateTable
CREATE TABLE IF NOT EXISTS "InvitacionAdmin" (
    "idInv" UUID NOT NULL,
    "idAdmin" UUID NOT NULL,
    "tokenHash" TEXT NOT NULL,
    "expiraEn" TIMESTAMP(3) NOT NULL,
    "usadoEn" TIMESTAMP(3),
    "creadoEn" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "InvitacionAdmin_pkey" PRIMARY KEY ("idInv")
);

-- CreateIndex
CREATE UNIQUE INDEX IF NOT EXISTS "InvitacionAdmin_tokenHash_key" ON "InvitacionAdmin"("tokenHash");

-- CreateIndex
CREATE INDEX IF NOT EXISTS "InvitacionAdmin_idAdmin_creadoEn_idx" ON "InvitacionAdmin"("idAdmin", "creadoEn");

-- AddForeignKey
DO $$
BEGIN
    IF NOT EXISTS (
        SELECT 1 FROM pg_constraint WHERE conname = 'InvitacionAdmin_idAdmin_fkey'
    ) THEN
        ALTER TABLE "InvitacionAdmin" ADD CONSTRAINT "InvitacionAdmin_idAdmin_fkey" FOREIGN KEY ("idAdmin") REFERENCES "Administrador"("idAdmin") ON DELETE CASCADE ON UPDATE CASCADE;
    END IF;
END $$;
