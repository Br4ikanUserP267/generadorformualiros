import type { NextApiRequest, NextApiResponse } from 'next'
import prisma from '@/lib/prisma'
import { getAuthUser } from '@/lib/auth-server'
import ExcelJS from 'exceljs'

export default async function handler(req: NextApiRequest, res: NextApiResponse) {
  if (req.method !== 'GET') {
    res.setHeader('Allow', ['GET'])
    return res.status(405).json({ error: 'Método no permitido' })
  }

  const user = await getAuthUser(req)
  if (!user) {
    return res.status(401).json({ error: 'No autorizado' })
  }

  try {
    const { q, clasificacion, nivelRiesgo } = req.query

    const where: any = {
      deletedAt: null,
    }

    if (clasificacion && String(clasificacion) !== 'TODOS') {
      where.clasificacion = {
        equals: String(clasificacion),
        mode: 'insensitive',
      }
    }

    if (q && String(q).trim()) {
      const queryStr = String(q).trim()
      where.OR = [
        { descripcion: { contains: queryStr, mode: 'insensitive' } },
        { codigo: { contains: queryStr, mode: 'insensitive' } },
        { clasificacion: { contains: queryStr, mode: 'insensitive' } },
        { efectosPosibles: { contains: queryStr, mode: 'insensitive' } },
        { controlFuente: { contains: queryStr, mode: 'insensitive' } },
        { controlMedio: { contains: queryStr, mode: 'insensitive' } },
        { controlIndividuo: { contains: queryStr, mode: 'insensitive' } },
      ]
    }

    // Filter by GTC 45 Risk Level if requested
    if (nivelRiesgo && String(nivelRiesgo) !== 'TODOS') {
      const nrFilter = String(nivelRiesgo).toUpperCase()
      if (nrFilter === 'MUY_ALTO' || nrFilter === 'I') {
        where.nivelRiesgo = { gt: 500 }
      } else if (nrFilter === 'ALTO' || nrFilter === 'II') {
        where.nivelRiesgo = { gt: 120, lte: 500 }
      } else if (nrFilter === 'MEDIO' || nrFilter === 'III') {
        where.nivelRiesgo = { gt: 20, lte: 120 }
      } else if (nrFilter === 'BAJO' || nrFilter === 'IV') {
        where.OR = [
          { nivelRiesgo: { lte: 20 } },
          { nivelRiesgo: null },
        ]
      }
    }

    const peligros = await prisma.peligroCatalogo.findMany({
      where,
      include: {
        planesAccion: {
          where: { deletedAt: null },
          orderBy: { orden: 'asc' },
        },
      },
      orderBy: [
        { clasificacion: 'asc' },
        { nivelRiesgo: 'desc' },
        { descripcion: 'asc' },
      ],
    })

    const workbook = new ExcelJS.Workbook()
    workbook.creator = 'SG-SST Matriz de Riesgos'
    workbook.created = new Date()

    // Sheet 1: Catálogo de Peligros
    const sheetPeligros = workbook.addWorksheet('Catálogo de Peligros', {
      views: [{ state: 'frozen', ySplit: 1 }],
    })

    sheetPeligros.columns = [
      { header: 'CÓDIGO', key: 'codigo', width: 14 },
      { header: 'CLASIFICACIÓN', key: 'clasificacion', width: 22 },
      { header: 'DESCRIPCIÓN DEL PELIGRO', key: 'descripcion', width: 45 },
      { header: 'EFECTOS POSIBLES', key: 'efectos', width: 35 },
      { header: 'CONTROL FUENTE', key: 'fuente', width: 28 },
      { header: 'CONTROL MEDIO', key: 'medio', width: 28 },
      { header: 'CONTROL INDIVIDUO', key: 'individuo', width: 28 },
      { header: 'ND', key: 'nd', width: 8 },
      { header: 'NE', key: 'ne', width: 8 },
      { header: 'NP', key: 'np', width: 8 },
      { header: 'INTERP NP', key: 'interpNp', width: 14 },
      { header: 'NC', key: 'nc', width: 8 },
      { header: 'NR', key: 'nr', width: 10 },
      { header: 'INTERP NR', key: 'interpNr', width: 22 },
      { header: 'ACEPTABILIDAD', key: 'aceptabilidad', width: 26 },
      { header: 'Nº EXPUESTOS', key: 'numExpuestos', width: 14 },
      { header: 'PEOR CONSECUENCIA', key: 'peorConsecuencia', width: 30 },
      { header: 'REQUISITO LEGAL', key: 'requisitoLegal', width: 16 },
      { header: 'ELIMINACIÓN', key: 'eliminacion', width: 24 },
      { header: 'SUSTITUCIÓN', key: 'sustitucion', width: 24 },
      { header: 'CONTROLES INGENIERÍA', key: 'controlesIngenieria', width: 28 },
      { header: 'CONTROLES ADMINISTRATIVOS', key: 'controlesAdmin', width: 30 },
      { header: 'EPP', key: 'epp', width: 24 },
    ]

    // Style Header Row
    const headerRow1 = sheetPeligros.getRow(1)
    headerRow1.height = 28
    headerRow1.font = { bold: true, color: { argb: 'FFFFFFFF' }, size: 10 }
    headerRow1.fill = {
      type: 'pattern',
      pattern: 'solid',
      fgColor: { argb: 'FF1F7D3E' },
    }
    headerRow1.alignment = { vertical: 'middle', horizontal: 'center' }

    peligros.forEach((p: any) => {
      sheetPeligros.addRow({
        codigo: p.codigo || '—',
        clasificacion: p.clasificacion,
        descripcion: p.descripcion,
        efectos: p.efectosPosibles || '',
        fuente: p.controlFuente || '',
        medio: p.controlMedio || '',
        individuo: p.controlIndividuo || '',
        nd: p.nivelDeficiencia ?? '',
        ne: p.nivelExposicion ?? '',
        np: p.nivelProbabilidad ?? '',
        interpNp: p.interpProbabilidad || '',
        nc: p.nivelConsecuencia ?? '',
        nr: p.nivelRiesgo ?? '',
        interpNr: p.interpRiesgo || '',
        aceptabilidad: p.aceptabilidad || '',
        numExpuestos: p.numExpuestos ?? '',
        peorConsecuencia: p.peorConsecuencia || '',
        requisitoLegal: p.requisitoLegal ? 'Sí' : 'No',
        eliminacion: p.eliminacion || '',
        sustitucion: p.sustitucion || '',
        controlesIngenieria: p.controlesIngenieria || '',
        controlesAdmin: p.controlesAdministrativos || '',
        epp: p.epp || '',
      })
    })

    // Sheet 2: Planes de Acción vinculados (si existen)
    const allPlanes: any[] = []
    peligros.forEach((p: any) => {
      if (p.planesAccion && p.planesAccion.length > 0) {
        p.planesAccion.forEach((plan: any) => {
          allPlanes.push({
            ...plan,
            codigoPeligro: p.codigo || '—',
            clasificacionPeligro: p.clasificacion,
            descripcionPeligro: p.descripcion,
          })
        })
      }
    })

    if (allPlanes.length > 0) {
      const sheetPlanes = workbook.addWorksheet('Planes de Acción', {
        views: [{ state: 'frozen', ySplit: 1 }],
      })
      sheetPlanes.columns = [
        { header: 'CÓDIGO PELIGRO', key: 'codigoPeligro', width: 16 },
        { header: 'CLASIFICACIÓN', key: 'clasificacionPeligro', width: 22 },
        { header: 'DESCRIPCIÓN PELIGRO', key: 'descripcionPeligro', width: 35 },
        { header: '¿QUÉ? (ACCIÓN REQUERIDA)', key: 'que', width: 35 },
        { header: '¿POR QUÉ? (JUSTIFICACIÓN)', key: 'porQue', width: 30 },
        { header: '¿DÓNDE? (LUGAR/ÁREA)', key: 'donde', width: 24 },
        { header: '¿QUIÉN? (RESPONSABLE)', key: 'quien', width: 25 },
        { header: 'FECHA INICIO', key: 'cuandoInicio', width: 16 },
        { header: 'FECHA FIN', key: 'cuandoFin', width: 16 },
        { header: '¿CÓMO? (MÉTODO)', key: 'como', width: 30 },
        { header: '¿CUÁNTO? (PRESUPUESTO)', key: 'cuanto', width: 22 },
        { header: 'ESTADO', key: 'estado', width: 16 },
      ]

      const headerRow2 = sheetPlanes.getRow(1)
      headerRow2.height = 28
      headerRow2.font = { bold: true, color: { argb: 'FFFFFFFF' }, size: 10 }
      headerRow2.fill = {
        type: 'pattern',
        pattern: 'solid',
        fgColor: { argb: 'FF1F7D3E' },
      }
      headerRow2.alignment = { vertical: 'middle', horizontal: 'center' }

      allPlanes.forEach((plan) => {
        sheetPlanes.addRow({
          codigoPeligro: plan.codigoPeligro,
          clasificacionPeligro: plan.clasificacionPeligro,
          descripcionPeligro: plan.descripcionPeligro,
          que: plan.que || '',
          porQue: plan.porQue || '',
          donde: plan.donde || '',
          quien: plan.quien || '',
          cuandoInicio: plan.cuandoInicio ? new Date(plan.cuandoInicio).toISOString().split('T')[0] : '',
          cuandoFin: plan.cuandoFin ? new Date(plan.cuandoFin).toISOString().split('T')[0] : '',
          como: plan.como || '',
          cuanto: plan.cuanto || '',
          estado: plan.estado || 'PENDIENTE',
        })
      })
    }

    const buffer = await workbook.xlsx.writeBuffer()

    res.setHeader(
      'Content-Type',
      'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet'
    )
    res.setHeader(
      'Content-Disposition',
      `attachment; filename="Catalogo_Peligros_SST_${new Date().toISOString().split('T')[0]}.xlsx"`
    )
    return res.status(200).send(Buffer.from(buffer))
  } catch (error: any) {
    console.error('Error GET /api/peligros/export:', error)
    return res.status(500).json({
      error: 'Error al exportar el catálogo a Excel',
      details: error?.message || String(error),
    })
  }
}
