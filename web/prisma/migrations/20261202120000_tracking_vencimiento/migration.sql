-- AlterTable: tracking de avisos y renovaciones para el panel de moderación
ALTER TABLE "Publicacion" ADD COLUMN     "fechaAviso10" TIMESTAMP(3);
ALTER TABLE "Publicacion" ADD COLUMN     "fechaAviso1" TIMESTAMP(3);
ALTER TABLE "Publicacion" ADD COLUMN     "renovaciones" INTEGER NOT NULL DEFAULT 0;
ALTER TABLE "Publicacion" ADD COLUMN     "fechaUltimaRenovacion" TIMESTAMP(3);
