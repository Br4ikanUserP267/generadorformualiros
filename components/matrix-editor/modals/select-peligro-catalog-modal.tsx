"use client"

import React, { useState, useEffect } from 'react'
import {
  X,
  Search,
  Flame,
  Plus,
  Check,
  Eye,
  AlertTriangle,
  CheckCircle2,
  AlertOctagon,
  Clock,
  Loader2,
  ChevronLeft,
  ChevronRight,
  ChevronsUpDown,
  Filter,
} from 'lucide-react'
import {
  CLASIFICACIONES_RIESGO,
  interpProbabilidad,
  interpNivelRiesgo,
  normalizeClasificacion,
  getClasificacionStyle,
} from '@/lib/gtc45-utils'
import { apiFetch } from '@/lib/utils'
import { PeligroPreviewModal } from '@/components/peligros/peligro-preview-modal'
import { ClasificacionFilterDropdown } from '@/components/peligros/clasificacion-filter-dropdown'
import { Popover, PopoverContent, PopoverTrigger } from '@/components/ui/popover'

interface SelectPeligroCatalogModalProps {
  open: boolean
  onOpenChange: (open: boolean) => void
  onSelectPeligros: (selectedPeligros: any[]) => void
}

export function SelectPeligroCatalogModal({
  open,
  onOpenChange,
  onSelectPeligros,
}: SelectPeligroCatalogModalProps) {
  const [catalog, setCatalog] = useState<any[]>([])
  const [loading, setLoading] = useState(true)
  const [loadError, setLoadError] = useState(false)
  const [levelMenuOpen, setLevelMenuOpen] = useState(false)
  const [pageSizeMenuOpen, setPageSizeMenuOpen] = useState(false)
  const [searchTerm, setSearchTerm] = useState('')
  const [selectedClasificacion, setSelectedClasificacion] = useState('TODOS')
  const [selectedNivelRiesgo, setSelectedNivelRiesgo] = useState('TODOS')
  const [selectedIds, setSelectedIds] = useState<string[]>([])
  const [previewItem, setPreviewItem] = useState<any | null>(null)
  const [classificationsList, setClassificationsList] = useState<string[]>(Array.from(CLASIFICACIONES_RIESGO))
  const [detailedCounts, setDetailedCounts] = useState<Record<string, number>>({})

  // Modal Pagination
  const [currentPage, setCurrentPage] = useState(1)
  const [pageSize, setPageSize] = useState(10)

  useEffect(() => {
    if (open) {
      fetchCatalog()
      setSelectedIds([])
      // Fetch dynamic classifications with counts
      apiFetch('/api/peligros/classifications')
        .then((res) => res.json())
        .then((data) => {
          if (Array.isArray(data.classifications) && data.classifications.length > 0) {
            setClassificationsList(data.classifications)
          }
          if (Array.isArray(data.detailed)) {
            const map: Record<string, number> = {}
            for (const d of data.detailed) {
              map[d.name] = d.count
            }
            setDetailedCounts(map)
          }
        })
        .catch(() => {})
    }
  }, [open])

  const fetchCatalog = async () => {
    setLoading(true)
    setLoadError(false)
    try {
      const res = await apiFetch('/api/peligros')
      if (!res.ok) throw new Error(`Catalogue request failed (${res.status})`)
      const data = await res.json()
      if (!Array.isArray(data.items)) throw new Error('Invalid catalogue response')
      setCatalog(data.items)
    } catch (err) {
      console.error('Error fetching catalog for modal:', err)
      setCatalog([])
      setLoadError(true)
    } finally {
      setLoading(false)
    }
  }

  // Hooks must run in the same order whether the modal is open or closed.
  useEffect(() => {
    setCurrentPage(1)
  }, [searchTerm, selectedClasificacion, selectedNivelRiesgo])

  if (!open) return null

  const filteredItems = catalog.filter((item) => {
    const matchesSearch =
      !searchTerm.trim() ||
      (item.descripcion || '').toLowerCase().includes(searchTerm.toLowerCase()) ||
      (item.codigo || '').toLowerCase().includes(searchTerm.toLowerCase()) ||
      (item.efectosPosibles || '').toLowerCase().includes(searchTerm.toLowerCase()) ||
      (item.clasificacion || '').toLowerCase().includes(searchTerm.toLowerCase()) ||
      (item.controlFuente || '').toLowerCase().includes(searchTerm.toLowerCase()) ||
      (item.controlMedio || '').toLowerCase().includes(searchTerm.toLowerCase()) ||
      (item.controlIndividuo || '').toLowerCase().includes(searchTerm.toLowerCase())

    const matchesClasif =
      selectedClasificacion === 'TODOS' ||
      (item.clasificacion || '').toUpperCase() === selectedClasificacion.toUpperCase()

    let matchesRisk = true
    if (selectedNivelRiesgo !== 'TODOS') {
      const nr = Number(item.nivelRiesgo || 0)
      if (selectedNivelRiesgo === 'MUY_ALTO') matchesRisk = nr > 500
      else if (selectedNivelRiesgo === 'ALTO') matchesRisk = nr > 120 && nr <= 500
      else if (selectedNivelRiesgo === 'MEDIO') matchesRisk = nr > 20 && nr <= 120
      else if (selectedNivelRiesgo === 'BAJO') matchesRisk = nr <= 20
    }

    return matchesSearch && matchesClasif && matchesRisk
  })

  const totalItems = filteredItems.length
  const totalPages = Math.max(1, Math.ceil(totalItems / pageSize))
  const paginatedItems = filteredItems.slice((currentPage - 1) * pageSize, currentPage * pageSize)

  const toggleSelect = (id: string) => {
    setSelectedIds((prev) =>
      prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id]
    )
  }

  const handleConfirmAdd = () => {
    const selected = catalog.filter((p) => selectedIds.includes(p.id))
    if (selected.length > 0) {
      onSelectPeligros(selected)
      onOpenChange(false)
    }
  }

  const handleAddSingle = (peligro: any) => {
    onSelectPeligros([peligro])
    onOpenChange(false)
  }

  return (
    <>
      <div className="fixed inset-0 z-[10000] flex items-center justify-center bg-black/60 backdrop-blur-sm p-4 sm:p-6 animate-in fade-in duration-200">
        <div className="bg-white rounded-3xl border border-[#dfe9e2] shadow-2xl w-full max-w-5xl max-h-[92vh] flex flex-col overflow-hidden">
          {/* Modal Header */}
          <header className="px-6 py-4 bg-[linear-gradient(180deg,#fcfdfc_0%,#f4f8f5_100%)] border-b border-[#dfe9e2] flex items-center justify-between gap-4 shrink-0">
            <div className="flex items-center gap-3.5 min-w-0">
              <div className="size-11 rounded-2xl bg-[#1F7D3E] text-white flex items-center justify-center shrink-0 shadow-sm shadow-[#1F7D3E]/20">
                <Flame className="size-5.5" />
              </div>
              <div className="min-w-0">
                <span className="text-[10px] font-black uppercase tracking-wider text-[#1F7D3E] bg-[#eef7f0] border border-[#d6ebd9] px-2.5 py-0.5 rounded-full inline-block">
                  CATÁLOGO DE PELIGROS CLÍNICOS
                </span>
                <h2 className="text-base sm:text-lg font-black text-[#163522] tracking-tight truncate mt-0.5">
                  Seleccionar Peligros para la Actividad
                </h2>
              </div>
            </div>

            <button
              type="button"
              onClick={() => onOpenChange(false)}
              className="size-9 rounded-xl border border-[#dfe9e2] bg-white hover:bg-[#f0f5f1] text-[#7a9182] hover:text-[#163522] flex items-center justify-center transition-all cursor-pointer shadow-2xs"
            >
              <X className="size-4.5" />
            </button>
          </header>

          {/* Filter Bar */}
          <div className="p-4 bg-white border-b border-[#dfe9e2] space-y-3 shrink-0">
            <div className="flex flex-col sm:flex-row items-center gap-3">
              <div className="relative flex-1 w-full">
                <Search className="size-4 text-[#7a9182] absolute left-3.5 top-1/2 -translate-y-1/2" />
                <input
                  type="text"
                  value={searchTerm}
                  onChange={(e) => setSearchTerm(e.target.value)}
                  placeholder="Buscar por peligro, efectos, controles o código..."
                  className="w-full text-xs font-medium pl-10 pr-4 py-2.5 rounded-xl border border-[#dfe9e2] bg-[#fbfdfb] focus:bg-white focus:border-[#1F7D3E] focus:outline-none"
                  autoFocus
                />
              </div>

              <div className="flex items-center gap-2 w-full sm:w-auto">
                <div className="w-full sm:w-64">
                  <ClasificacionFilterDropdown
                    value={selectedClasificacion}
                    onChange={setSelectedClasificacion}
                    options={classificationsList}
                    detailedCounts={detailedCounts}
                    totalCount={catalog.length}
                  />
                </div>

                <Popover open={levelMenuOpen} onOpenChange={setLevelMenuOpen}>
                  <PopoverTrigger asChild>
                    <button type="button" className="flex flex-1 sm:flex-none items-center justify-between gap-2 px-3 py-2.5 rounded-xl border border-[#dfe9e2] bg-white hover:bg-[#fafcfa] text-xs font-bold text-[#4e6355] shadow-2xs">
                      <Filter className="size-3.5 text-[#1F7D3E]" />
                      <span>{({ TODOS: 'Todos los niveles', MUY_ALTO: 'Nivel I (Muy Alto)', ALTO: 'Nivel II (Alto)', MEDIO: 'Nivel III (Medio)', BAJO: 'Nivel IV (Bajo)' } as Record<string, string>)[selectedNivelRiesgo]}</span>
                      <ChevronsUpDown className="size-3.5 text-[#7a9182]" />
                    </button>
                  </PopoverTrigger>
                  <PopoverContent align="end" className="z-[10030] w-56 rounded-2xl border-[#dfe9e2] p-2 shadow-2xl">
                    {Object.entries({ TODOS: 'Todos los niveles', MUY_ALTO: 'Nivel I (Muy Alto)', ALTO: 'Nivel II (Alto)', MEDIO: 'Nivel III (Medio)', BAJO: 'Nivel IV (Bajo)' }).map(([value, label]) => (
                      <button key={value} type="button" onClick={() => { setSelectedNivelRiesgo(value); setLevelMenuOpen(false) }} className={`w-full flex items-center justify-between px-3 py-2 rounded-xl text-xs font-bold text-left ${selectedNivelRiesgo === value ? 'bg-[#1F7D3E] text-white' : 'text-[#163522] hover:bg-[#f4f8f5]'}`}>
                        <span>{label}</span>{selectedNivelRiesgo === value && <Check className="size-3.5" />}
                      </button>
                    ))}
                  </PopoverContent>
                </Popover>
              </div>
            </div>
          </div>

          {/* Hazard List */}
          <div className="flex-1 min-h-0 overflow-y-auto p-4 sm:p-6 bg-[#fcfdfc]">
            {loading ? (
              <div className="py-20 flex flex-col items-center justify-center space-y-3">
                <Loader2 className="size-8 animate-spin text-[#1F7D3E]" />
                <p className="text-xs font-bold text-[#7a9182]">Cargando catálogo...</p>
              </div>
            ) : loadError ? (
              <div className="py-16 text-center space-y-3" role="alert">
                <div className="text-sm font-black text-[#163522]">No se pudo cargar el catálogo de peligros</div>
                <p className="text-xs text-[#7a9182]">Verifica la conexión e intenta nuevamente.</p>
                <button type="button" onClick={fetchCatalog} className="px-4 py-2 rounded-xl bg-[#1F7D3E] text-white text-xs font-bold">Reintentar</button>
              </div>
            ) : filteredItems.length === 0 ? (
              <div className="py-16 text-center space-y-3">
                <div className="size-12 rounded-2xl bg-[#f0f5f1] text-[#7a9182] flex items-center justify-center mx-auto">
                  <Flame className="size-6" />
                </div>
                <div className="text-sm font-black text-[#163522]">No se encontraron peligros en el catálogo</div>
                <p className="text-xs text-[#7a9182]">
                  Intenta ajustar los filtros de búsqueda o registra nuevos peligros desde el Catálogo Maestro.
                </p>
              </div>
            ) : (
              <div className="space-y-3">
                {paginatedItems.map((item) => {
                  const isChecked = selectedIds.includes(item.id)
                  const riskInfo = interpNivelRiesgo(Number(item.nivelRiesgo || 0))

                  return (
                    <div
                      key={item.id}
                      onClick={() => toggleSelect(item.id)}
                      className={`p-4 rounded-2xl border transition-all cursor-pointer flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4 ${
                        isChecked
                          ? 'border-[#1F7D3E] bg-[#f0f9f1] ring-2 ring-[#1F7D3E]/20 shadow-xs'
                          : 'border-[#dfe9e2] bg-white hover:border-[#bfd7c5] hover:bg-[#fafcfa]'
                      }`}
                    >
                      {/* Left details */}
                      <div className="flex items-start gap-3.5 min-w-0 flex-1">
                        <div className="pt-0.5">
                          <input
                            type="checkbox"
                            checked={isChecked}
                            onChange={() => {}} // handled by parent div
                            className="size-4.5 text-[#1F7D3E] rounded border-[#dfe9e2] focus:ring-[#1F7D3E] cursor-pointer"
                          />
                        </div>

                        <div className="space-y-1.5 min-w-0 flex-1">
                          <div className="flex items-center gap-2 flex-wrap">
                            {item.codigo && (
                              <span className="font-mono text-[11px] font-black text-[#1F7D3E] bg-[#eef7f0] border border-[#d6ebd9] px-2 py-0.5 rounded-md">
                                {item.codigo}
                              </span>
                            )}
                            {(() => {
                              const style = getClasificacionStyle(item.clasificacion)
                              return (
                                <span
                                  className={`inline-flex items-center gap-1 rounded-md ${style.bg} ${style.text} border ${style.border} px-2 py-0.5 text-[10px] font-black uppercase tracking-wider`}
                                >
                                  <span className={`size-1.5 rounded-full ${style.dot}`} />
                                  <span>{normalizeClasificacion(item.clasificacion)}</span>
                                </span>
                              )
                            })()}
                            {riskInfo.label && (
                              <span
                                className="text-[10px] font-black text-white px-2 py-0.5 rounded-full"
                                style={{ backgroundColor: riskInfo.color }}
                              >
                                NR: {item.nivelRiesgo} • {riskInfo.label}
                              </span>
                            )}
                          </div>

                          <div className="text-xs sm:text-sm font-black text-[#163522] leading-snug">
                            {item.descripcion}
                          </div>

                          {item.efectosPosibles && (
                            <div className="text-[11px] text-[#5e6b62] font-medium truncate">
                              <strong className="text-[#355244]">Efectos:</strong> {item.efectosPosibles}
                            </div>
                          )}

                          {/* Controls preview */}
                          {(item.controlFuente || item.controlMedio || item.controlIndividuo) && (
                            <div className="text-[10.5px] text-[#7a9182] font-medium truncate pt-0.5">
                              <span className="font-bold text-[#2c4033]">Controles: </span>
                              {[
                                item.controlFuente ? `Fuente: ${item.controlFuente}` : '',
                                item.controlMedio ? `Medio: ${item.controlMedio}` : '',
                                item.controlIndividuo ? `Individuo: ${item.controlIndividuo}` : '',
                              ]
                                .filter(Boolean)
                                .join(' | ')}
                            </div>
                          )}
                        </div>
                      </div>

                      {/* Right Actions: Preview + Quick Add */}
                      <div className="flex items-center gap-2 shrink-0 self-end sm:self-center" onClick={(e) => e.stopPropagation()}>
                        <button
                          type="button"
                          onClick={() => setPreviewItem(item)}
                          className="size-8 rounded-xl border border-[#dfe9e2] bg-white hover:bg-[#eef7f0] text-[#1F7D3E] flex items-center justify-center transition-all cursor-pointer shadow-2xs"
                          title="Ver detalle completo de este peligro"
                        >
                          <Eye className="size-4" />
                        </button>

                        <button
                          type="button"
                          onClick={() => handleAddSingle(item)}
                          className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-white hover:bg-[#eef7f0] text-[#1F7D3E] border border-[#d6ebd9] text-xs font-black transition-all cursor-pointer shadow-2xs"
                        >
                          <Plus className="size-3.5" />
                          <span>Agregar</span>
                        </button>
                      </div>
                    </div>
                  )
                })}
              </div>
            )}
          </div>

          {/* Pagination Bar inside Modal */}
          {totalItems > 0 && (
            <div className="px-6 py-3 bg-[#f8faf9] border-t border-[#dfe9e2] flex flex-col sm:flex-row items-center justify-between gap-3 shrink-0">
              <div className="text-xs font-semibold text-[#5e6b62]">
                Mostrando <span className="font-bold text-[#1F7D3E] tabular-nums">{(currentPage - 1) * pageSize + 1}</span> –{' '}
                <span className="font-bold text-[#1F7D3E] tabular-nums">{Math.min(totalItems, currentPage * pageSize)}</span> de{' '}
                <span className="font-bold text-[#1F7D3E] tabular-nums">{totalItems}</span> peligros
              </div>

              {totalPages > 1 && (
                <div className="flex items-center gap-1.5">
                  <button
                    type="button"
                    disabled={currentPage <= 1}
                    onClick={() => setCurrentPage((p) => Math.max(1, p - 1))}
                    className="size-7 rounded-lg border border-[#dfe9e2] bg-white flex items-center justify-center text-[#5e6b62] hover:bg-[#eef7f0] disabled:opacity-40 disabled:pointer-events-none cursor-pointer"
                  >
                    <ChevronLeft className="size-3.5" />
                  </button>

                  <span className="text-xs font-bold text-[#163522] px-2">
                    {currentPage} / {totalPages}
                  </span>

                  <button
                    type="button"
                    disabled={currentPage >= totalPages}
                    onClick={() => setCurrentPage((p) => Math.min(totalPages, p + 1))}
                    className="size-7 rounded-lg border border-[#dfe9e2] bg-white flex items-center justify-center text-[#5e6b62] hover:bg-[#eef7f0] disabled:opacity-40 disabled:pointer-events-none cursor-pointer"
                  >
                    <ChevronRight className="size-3.5" />
                  </button>
                </div>
              )}

              <div className="flex items-center gap-2">
                <span className="text-xs font-bold text-[#5e6b62]">Mostrar:</span>
                <Popover open={pageSizeMenuOpen} onOpenChange={setPageSizeMenuOpen}>
                  <PopoverTrigger asChild>
                    <button type="button" aria-label="Peligros por página" className="flex items-center gap-2 rounded-xl border border-[#dfe9e2] bg-white px-3 py-2 text-xs font-bold text-[#163522] shadow-2xs transition-colors hover:border-[#b8cfc1] hover:bg-[#fafcfa]">
                      <span>{pageSize} por pág.</span>
                      <ChevronsUpDown className="size-3.5 text-[#7a9182]" />
                    </button>
                  </PopoverTrigger>
                  <PopoverContent align="end" side="top" className="z-[10030] w-40 rounded-2xl border-[#dfe9e2] p-2 shadow-2xl">
                    {[10, 20, 50].map((size) => (
                      <button key={size} type="button" onClick={() => { setPageSize(size); setCurrentPage(1); setPageSizeMenuOpen(false) }} className={`w-full flex items-center justify-between rounded-xl px-3 py-2 text-left text-xs font-bold transition-colors ${pageSize === size ? 'bg-[#1F7D3E] text-white' : 'text-[#163522] hover:bg-[#f4f8f5]'}`}>
                        <span>{size} por pág.</span>
                        {pageSize === size && <Check className="size-3.5" />}
                      </button>
                    ))}
                  </PopoverContent>
                </Popover>
              </div>
            </div>
          )}

          {/* Modal Footer */}
          <footer className="px-6 py-4 bg-white border-t border-[#dfe9e2] flex items-center justify-between gap-4 shrink-0">
            <div className="text-xs font-medium text-[#7a9182]">
              {selectedIds.length > 0 ? (
                <span className="font-bold text-[#1F7D3E]">
                  {selectedIds.length} {selectedIds.length === 1 ? 'peligro seleccionado' : 'peligros seleccionados'}
                </span>
              ) : (
                <span>Selecciona los peligros que deseas incluir en esta actividad</span>
              )}
            </div>

            <div className="flex items-center gap-2.5">
              <button
                type="button"
                onClick={() => onOpenChange(false)}
                className="px-4 py-2 rounded-xl border border-[#dfe9e2] bg-white hover:bg-[#f0f5f1] text-[#5e6b62] text-xs font-bold transition-colors cursor-pointer"
              >
                Cancelar
              </button>

              <button
                type="button"
                disabled={selectedIds.length === 0}
                onClick={handleConfirmAdd}
                className="inline-flex items-center gap-2 px-5 py-2 rounded-xl bg-[#1F7D3E] hover:bg-[#186331] text-white text-xs font-black shadow-sm shadow-[#1F7D3E]/20 transition-all cursor-pointer disabled:opacity-50"
              >
                <Check className="size-4" />
                <span>Agregar Seleccionados ({selectedIds.length})</span>
              </button>
            </div>
          </footer>
        </div>
      </div>

      <PeligroPreviewModal
        open={Boolean(previewItem)}
        onOpenChange={(v) => {
          if (!v) setPreviewItem(null)
        }}
        peligro={previewItem}
      />
    </>
  )
}
