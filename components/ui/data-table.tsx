import { useState } from "react"
import { Search, ChevronLeft, ChevronRight, ChevronsLeft, ChevronsRight } from "lucide-react"
import { Input } from "@/components/ui/input"
import { Button } from "@/components/ui/button"
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table"

export interface Column<T> {
  header: string
  accessorKey?: keyof T | ((item: T) => React.ReactNode)
  cell?: (item: T) => React.ReactNode
  className?: string
}

interface DataTableProps<T> {
  data: T[]
  columns: Column<T>[]
  searchPlaceholder?: string
  searchKey?: keyof T | ((item: T) => string)
  emptyMessage?: React.ReactNode
  pageSize?: number
}

export function DataTable<T>({
  data,
  columns,
  searchPlaceholder = "Buscar...",
  searchKey,
  emptyMessage = "No hay resultados.",
  pageSize = 10,
}: DataTableProps<T>) {
  const [searchQuery, setSearchQuery] = useState("")
  const [currentPage, setCurrentPage] = useState(1)

  // Filter data
  const filteredData = data.filter((item) => {
    if (!searchQuery || !searchKey) return true
    
    const value = typeof searchKey === 'function' 
      ? searchKey(item)
      : String(item[searchKey] || '')
      
    return value.toLowerCase().includes(searchQuery.toLowerCase())
  })

  // Pagination
  const totalPages = Math.max(1, Math.ceil(filteredData.length / pageSize))
  const visiblePage = Math.min(currentPage, totalPages)
  const startIndex = (visiblePage - 1) * pageSize
  const paginatedData = filteredData.slice(startIndex, startIndex + pageSize)

  // Handlers
  const goToPage = (page: number) => {
    setCurrentPage(Math.max(1, Math.min(page, totalPages)))
  }

  return (
    <div className="space-y-4">
      {searchKey && (
        <div className="flex items-center gap-2">
          <div className="relative w-full max-w-sm">
            <Search aria-hidden="true" className="absolute left-2.5 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
            <Input
              aria-label={searchPlaceholder}
              placeholder={searchPlaceholder}
              value={searchQuery}
              onChange={(e) => {
                setSearchQuery(e.target.value)
                setCurrentPage(1) // Reset to first page on search
              }}
              className="pl-9"
            />
          </div>
        </div>
      )}

      <div className="rounded-md border bg-card overflow-x-auto">
        <Table>
          <TableHeader>
            <TableRow>
              {columns.map((col, i) => (
                <TableHead key={i} className={col.className}>
                  {col.header}
                </TableHead>
              ))}
            </TableRow>
          </TableHeader>
          <TableBody>
            {paginatedData.length === 0 ? (
              <TableRow>
                <TableCell colSpan={columns.length} className="h-24 text-center text-muted-foreground">
                  {emptyMessage}
                </TableCell>
              </TableRow>
            ) : (
              paginatedData.map((item, rowIndex) => (
                <TableRow key={rowIndex}>
                  {columns.map((col, colIndex) => (
                    <TableCell key={colIndex} className={col.className}>
                      {col.cell 
                        ? col.cell(item) 
                        : col.accessorKey 
                          ? (typeof col.accessorKey === 'function' 
                              ? col.accessorKey(item) 
                              : String(item[col.accessorKey as keyof T] || ''))
                          : null}
                    </TableCell>
                  ))}
                </TableRow>
              ))
            )}
          </TableBody>
        </Table>
      </div>

      {/* Pagination Controls */}
      {totalPages > 1 && (
        <div className="flex flex-col sm:flex-row items-center justify-between gap-3 px-2">
          <div className="text-sm text-muted-foreground">
            Mostrando {startIndex + 1} a {Math.min(startIndex + pageSize, filteredData.length)} de {filteredData.length} registros
          </div>
          <div className="flex flex-wrap items-center justify-center gap-2">
            <Button
              variant="outline"
              size="icon"
              className="h-11 w-11 md:h-8 md:w-8"
              aria-label="Ir a la primera página"
              onClick={() => goToPage(1)}
              disabled={visiblePage === 1}
            >
              <ChevronsLeft className="h-4 w-4" />
            </Button>
            <Button
              variant="outline"
              size="icon"
              className="h-11 w-11 md:h-8 md:w-8"
              aria-label="Ir a la página anterior"
              onClick={() => goToPage(visiblePage - 1)}
              disabled={visiblePage === 1}
            >
              <ChevronLeft className="h-4 w-4" />
            </Button>
            
            <span className="text-sm font-medium px-2">
              Página {visiblePage} de {totalPages}
            </span>
            
            <Button
              variant="outline"
              size="icon"
              className="h-11 w-11 md:h-8 md:w-8"
              aria-label="Ir a la página siguiente"
              onClick={() => goToPage(visiblePage + 1)}
              disabled={visiblePage === totalPages}
            >
              <ChevronRight className="h-4 w-4" />
            </Button>
            <Button
              variant="outline"
              size="icon"
              className="h-11 w-11 md:h-8 md:w-8"
              aria-label="Ir a la última página"
              onClick={() => goToPage(totalPages)}
              disabled={visiblePage === totalPages}
            >
              <ChevronsRight className="h-4 w-4" />
            </Button>
          </div>
        </div>
      )}
    </div>
  )
}
