'use client'

import { useState, useCallback, useMemo } from 'react'
import { callAIAgent } from '@/lib/aiAgent'
import parseLLMJson from '@/lib/jsonParser'
import { cn } from '@/lib/utils'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { Card, CardContent } from '@/components/ui/card'
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select'
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table'
import { Badge } from '@/components/ui/badge'
import { Skeleton } from '@/components/ui/skeleton'
import { Switch } from '@/components/ui/switch'
import { Spinner } from '@/components/ui/spinner'
import { FiSearch, FiDownload, FiMapPin, FiBriefcase, FiDollarSign, FiClock, FiExternalLink, FiChevronUp, FiChevronDown, FiFilter, FiAlertCircle, FiX } from 'react-icons/fi'
import { BsBuilding } from 'react-icons/bs'

// --- Constants ---
const JOB_FETCHER_AGENT_ID = '698f3c69755531074f039fc4'

// --- Types ---
interface SearchFilters {
  jobTitle: string
  location: string
  remotePreference: 'Any' | 'Remote' | 'Hybrid' | 'Onsite'
  experienceLevel: 'Any' | 'Entry' | 'Mid' | 'Senior'
  salaryMin: string
  salaryMax: string
  datePosted: 'Any' | '24h' | 'Week' | 'Month'
}

interface Job {
  job_title: string
  company: string
  location: string
  salary: string
  posted: string
  source: string
  url: string
  description: string
}

type SortField = keyof Job | null
type SortDirection = 'asc' | 'desc'

// --- Sample Data ---
const SAMPLE_JOBS: Job[] = [
  {
    job_title: 'Senior Frontend Engineer',
    company: 'GreenTech Solutions',
    location: 'San Francisco, CA (Remote)',
    salary: '$145,000 - $185,000',
    posted: '2 days ago',
    source: 'LinkedIn',
    url: 'https://example.com/job/1',
    description: 'We are looking for a Senior Frontend Engineer to lead our product development. Experience with React, TypeScript, and modern CSS frameworks required.'
  },
  {
    job_title: 'Full Stack Developer',
    company: 'Evergreen Labs',
    location: 'New York, NY (Hybrid)',
    salary: '$120,000 - $160,000',
    posted: '1 day ago',
    source: 'Indeed',
    url: 'https://example.com/job/2',
    description: 'Join our growing team as a Full Stack Developer. Work with Node.js, React, and PostgreSQL to build scalable web applications.'
  },
  {
    job_title: 'DevOps Engineer',
    company: 'CloudForest Inc.',
    location: 'Austin, TX (Remote)',
    salary: '$130,000 - $170,000',
    posted: '3 days ago',
    source: 'Glassdoor',
    url: 'https://example.com/job/3',
    description: 'Seeking an experienced DevOps Engineer to manage our cloud infrastructure on AWS. Terraform, Docker, and Kubernetes experience preferred.'
  },
  {
    job_title: 'Product Designer',
    company: 'Willow Design Co.',
    location: 'Seattle, WA (Onsite)',
    salary: '$110,000 - $140,000',
    posted: '5 days ago',
    source: 'Dribbble',
    url: 'https://example.com/job/4',
    description: 'Creative Product Designer needed to shape the future of our SaaS platform. Figma expertise and strong portfolio required.'
  },
  {
    job_title: 'Backend Engineer',
    company: 'Oakwood Systems',
    location: 'Chicago, IL (Remote)',
    salary: '$125,000 - $165,000',
    posted: '4 hours ago',
    source: 'LinkedIn',
    url: 'https://example.com/job/5',
    description: 'Backend Engineer role focused on building high-performance APIs with Go and Python. Microservices architecture experience is a plus.'
  }
]

const SAMPLE_FILTERS: SearchFilters = {
  jobTitle: 'Frontend Engineer',
  location: 'San Francisco, CA',
  remotePreference: 'Remote',
  experienceLevel: 'Senior',
  salaryMin: '120000',
  salaryMax: '200000',
  datePosted: 'Week'
}

const SAMPLE_SUMMARY = 'Found 5 matching positions across LinkedIn, Indeed, Glassdoor, and Dribbble. Most roles offer remote options with competitive salaries ranging from $110K to $185K. The tech sector in your specified area is actively hiring senior-level talent.'

// --- Helpers ---
function renderMarkdown(text: string) {
  if (!text) return null
  return (
    <div className="space-y-1.5">
      {text.split('\n').map((line, i) => {
        if (line.startsWith('### ')) return <h4 key={i} className="font-semibold text-sm mt-3 mb-1">{line.slice(4)}</h4>
        if (line.startsWith('## ')) return <h3 key={i} className="font-semibold text-base mt-3 mb-1">{line.slice(3)}</h3>
        if (line.startsWith('# ')) return <h2 key={i} className="font-bold text-lg mt-4 mb-2">{line.slice(2)}</h2>
        if (line.startsWith('- ') || line.startsWith('* ')) return <li key={i} className="ml-4 list-disc text-sm">{formatInline(line.slice(2))}</li>
        if (/^\d+\.\s/.test(line)) return <li key={i} className="ml-4 list-decimal text-sm">{formatInline(line.replace(/^\d+\.\s/, ''))}</li>
        if (!line.trim()) return <div key={i} className="h-1" />
        return <p key={i} className="text-sm">{formatInline(line)}</p>
      })}
    </div>
  )
}

function formatInline(text: string) {
  const parts = text.split(/\*\*(.*?)\*\*/g)
  if (parts.length === 1) return text
  return parts.map((part, i) =>
    i % 2 === 1 ? <strong key={i} className="font-semibold">{part}</strong> : part
  )
}

// --- Sub-Components ---

function RemoteToggle({ value, onChange }: { value: string; onChange: (v: 'Any' | 'Remote' | 'Hybrid' | 'Onsite') => void }) {
  const options: Array<{ label: string; value: 'Any' | 'Remote' | 'Hybrid' | 'Onsite' }> = [
    { label: 'Any', value: 'Any' },
    { label: 'Remote', value: 'Remote' },
    { label: 'Hybrid', value: 'Hybrid' },
    { label: 'Onsite', value: 'Onsite' },
  ]
  return (
    <div className="flex gap-1.5 p-1 rounded-xl bg-secondary/60 backdrop-blur-sm">
      {options.map((opt) => (
        <button
          key={opt.value}
          type="button"
          onClick={() => onChange(opt.value)}
          className={cn(
            'px-4 py-2 rounded-lg text-sm font-medium transition-all duration-200',
            value === opt.value
              ? 'bg-primary text-primary-foreground shadow-md'
              : 'text-muted-foreground hover:text-foreground hover:bg-white/40'
          )}
        >
          {opt.label}
        </button>
      ))}
    </div>
  )
}

function SortIcon({ field, sortField, sortDirection }: { field: keyof Job; sortField: SortField; sortDirection: SortDirection }) {
  if (sortField !== field) {
    return <FiChevronDown className="w-3.5 h-3.5 text-muted-foreground/40" />
  }
  return sortDirection === 'asc'
    ? <FiChevronUp className="w-3.5 h-3.5 text-primary" />
    : <FiChevronDown className="w-3.5 h-3.5 text-primary" />
}

function SkeletonRows() {
  return (
    <>
      {Array.from({ length: 5 }).map((_, i) => (
        <TableRow key={i}>
          <TableCell><Skeleton className="h-5 w-40" /></TableCell>
          <TableCell><Skeleton className="h-5 w-28" /></TableCell>
          <TableCell><Skeleton className="h-5 w-32" /></TableCell>
          <TableCell><Skeleton className="h-5 w-28" /></TableCell>
          <TableCell><Skeleton className="h-5 w-20" /></TableCell>
          <TableCell><Skeleton className="h-5 w-16" /></TableCell>
        </TableRow>
      ))}
    </>
  )
}

function JobDetailPanel({ job, onClose }: { job: Job; onClose: () => void }) {
  return (
    <Card className="backdrop-blur-[16px] bg-white/75 border border-white/[0.18] shadow-md rounded-xl">
      <CardContent className="p-5">
        <div className="flex items-start justify-between mb-3">
          <div className="flex-1 min-w-0">
            <h3 className="font-semibold text-base text-foreground truncate">{job?.job_title ?? 'Untitled'}</h3>
            <div className="flex items-center gap-2 mt-1">
              <BsBuilding className="w-3.5 h-3.5 text-muted-foreground flex-shrink-0" />
              <span className="text-sm text-muted-foreground">{job?.company ?? 'Unknown'}</span>
            </div>
          </div>
          <button onClick={onClose} className="p-1.5 rounded-lg hover:bg-secondary transition-colors flex-shrink-0">
            <FiX className="w-4 h-4 text-muted-foreground" />
          </button>
        </div>
        <div className="flex flex-wrap gap-2 mb-3">
          {job?.location && (
            <Badge variant="secondary" className="text-xs font-normal gap-1">
              <FiMapPin className="w-3 h-3" />
              {job.location}
            </Badge>
          )}
          {job?.salary && (
            <Badge variant="secondary" className="text-xs font-normal gap-1">
              <FiDollarSign className="w-3 h-3" />
              {job.salary}
            </Badge>
          )}
          {job?.posted && (
            <Badge variant="secondary" className="text-xs font-normal gap-1">
              <FiClock className="w-3 h-3" />
              {job.posted}
            </Badge>
          )}
          {job?.source && (
            <Badge variant="outline" className="text-xs font-normal">
              {job.source}
            </Badge>
          )}
        </div>
        {job?.description && (
          <div className="text-sm text-muted-foreground leading-relaxed mb-3">
            {renderMarkdown(job.description)}
          </div>
        )}
        {job?.url && (
          <a
            href={job.url}
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex items-center gap-1.5 text-sm font-medium text-primary hover:underline"
          >
            View Job Posting <FiExternalLink className="w-3.5 h-3.5" />
          </a>
        )}
      </CardContent>
    </Card>
  )
}

function AgentInfoSection({ isActive }: { isActive: boolean }) {
  return (
    <Card className="backdrop-blur-[16px] bg-white/50 border border-white/[0.18] shadow-sm rounded-xl">
      <CardContent className="p-4">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-3">
            <div className={cn('w-2 h-2 rounded-full flex-shrink-0', isActive ? 'bg-green-500 animate-pulse' : 'bg-muted-foreground/30')} />
            <div>
              <p className="text-xs font-medium text-foreground">Job Fetcher Agent</p>
              <p className="text-xs text-muted-foreground">Searches job platforms and aggregates listings</p>
            </div>
          </div>
          <Badge variant={isActive ? 'default' : 'secondary'} className="text-[10px]">
            {isActive ? 'Active' : 'Idle'}
          </Badge>
        </div>
      </CardContent>
    </Card>
  )
}

// --- Main Page ---
export default function Page() {
  // Search filters
  const [filters, setFilters] = useState<SearchFilters>({
    jobTitle: '',
    location: '',
    remotePreference: 'Any',
    experienceLevel: 'Any',
    salaryMin: '',
    salaryMax: '',
    datePosted: 'Any',
  })

  // Results state
  const [jobs, setJobs] = useState<Job[]>([])
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [totalCount, setTotalCount] = useState(0)
  const [searchSummary, setSearchSummary] = useState('')

  // Sort state
  const [sortField, setSortField] = useState<SortField>(null)
  const [sortDirection, setSortDirection] = useState<SortDirection>('asc')
  const [sortClickCount, setSortClickCount] = useState(0)

  // UI state
  const [showSampleData, setShowSampleData] = useState(false)
  const [selectedJob, setSelectedJob] = useState<Job | null>(null)
  const [hasSearched, setHasSearched] = useState(false)

  // Determine which data to show
  const displayJobs = showSampleData && jobs.length === 0 && !hasSearched ? SAMPLE_JOBS : jobs
  const displayTotalCount = showSampleData && jobs.length === 0 && !hasSearched ? SAMPLE_JOBS.length : totalCount
  const displaySummary = showSampleData && jobs.length === 0 && !hasSearched ? SAMPLE_SUMMARY : searchSummary
  const displayFilters = showSampleData && !hasSearched ? SAMPLE_FILTERS : filters

  // Sorted jobs
  const sortedJobs = useMemo(() => {
    if (!sortField || !Array.isArray(displayJobs)) return displayJobs
    const sorted = [...displayJobs].sort((a, b) => {
      const aVal = (a?.[sortField] ?? '').toString().toLowerCase()
      const bVal = (b?.[sortField] ?? '').toString().toLowerCase()
      if (aVal < bVal) return sortDirection === 'asc' ? -1 : 1
      if (aVal > bVal) return sortDirection === 'asc' ? 1 : -1
      return 0
    })
    return sorted
  }, [displayJobs, sortField, sortDirection])

  // Handle sort column click
  const handleSort = useCallback((field: keyof Job) => {
    if (sortField !== field) {
      setSortField(field)
      setSortDirection('asc')
      setSortClickCount(1)
    } else {
      const nextCount = sortClickCount + 1
      if (nextCount === 2) {
        setSortDirection('desc')
        setSortClickCount(2)
      } else {
        setSortField(null)
        setSortDirection('asc')
        setSortClickCount(0)
      }
    }
  }, [sortField, sortClickCount])

  // Update filter helper
  const updateFilter = useCallback(<K extends keyof SearchFilters>(key: K, value: SearchFilters[K]) => {
    setFilters(prev => ({ ...prev, [key]: value }))
  }, [])

  // Search handler
  const handleSearch = useCallback(async () => {
    const activeFilters = showSampleData && !hasSearched ? SAMPLE_FILTERS : filters
    if (!activeFilters.jobTitle.trim()) return

    setLoading(true)
    setError(null)
    setJobs([])
    setSelectedJob(null)
    setHasSearched(true)
    setSortField(null)
    setSortClickCount(0)

    const message = `Search for jobs with these filters:
- Job Title: ${activeFilters.jobTitle}
- Location: ${activeFilters.location || 'Any'}
- Remote Preference: ${activeFilters.remotePreference}
- Experience Level: ${activeFilters.experienceLevel}
- Salary Range: ${activeFilters.salaryMin ? '$' + activeFilters.salaryMin : 'Any'} - ${activeFilters.salaryMax ? '$' + activeFilters.salaryMax : 'Any'}
- Date Posted: ${activeFilters.datePosted}`

    try {
      const result = await callAIAgent(message, JOB_FETCHER_AGENT_ID)

      if (result.success) {
        const parsed = parseLLMJson(result.response?.result || result.response)
        const jobsData = Array.isArray(parsed?.jobs) ? parsed.jobs : []
        setJobs(jobsData)
        setTotalCount(parsed?.total_count || jobsData.length)
        setSearchSummary(parsed?.search_summary || '')
      } else {
        setError(result.error || 'Failed to fetch jobs. Please try again.')
      }
    } catch {
      setError('An unexpected error occurred. Please try again.')
    } finally {
      setLoading(false)
    }
  }, [filters, showSampleData, hasSearched])

  // CSV Export handler
  const handleExportCSV = useCallback(() => {
    if (!Array.isArray(displayJobs) || displayJobs.length === 0) return

    const headers = ['Job Title', 'Company', 'Location', 'Salary', 'Posted', 'Source', 'URL', 'Description']
    const csvRows = [headers.join(',')]

    for (const job of displayJobs) {
      const row = [
        `"${(job?.job_title || '').replace(/"/g, '""')}"`,
        `"${(job?.company || '').replace(/"/g, '""')}"`,
        `"${(job?.location || '').replace(/"/g, '""')}"`,
        `"${(job?.salary || '').replace(/"/g, '""')}"`,
        `"${(job?.posted || '').replace(/"/g, '""')}"`,
        `"${(job?.source || '').replace(/"/g, '""')}"`,
        `"${(job?.url || '').replace(/"/g, '""')}"`,
        `"${(job?.description || '').replace(/"/g, '""')}"`,
      ]
      csvRows.push(row.join(','))
    }

    const csvString = csvRows.join('\n')
    const blob = new Blob([csvString], { type: 'text/csv;charset=utf-8;' })
    const url = URL.createObjectURL(blob)
    const link = document.createElement('a')
    link.href = url
    link.download = 'jobhunter_results.csv'
    document.body.appendChild(link)
    link.click()
    document.body.removeChild(link)
    URL.revokeObjectURL(url)
  }, [displayJobs])

  // Determine active input values
  const activeFilters = showSampleData && !hasSearched ? displayFilters : filters

  return (
    <div className="min-h-screen" style={{ background: 'linear-gradient(135deg, hsl(120, 25%, 96%) 0%, hsl(140, 30%, 94%) 35%, hsl(160, 25%, 95%) 70%, hsl(100, 20%, 96%) 100%)' }}>
      <div className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8 py-6 space-y-6">

        {/* Header */}
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-xl bg-primary flex items-center justify-center shadow-md">
              <FiBriefcase className="w-5 h-5 text-primary-foreground" />
            </div>
            <div>
              <h1 className="text-xl font-semibold text-foreground tracking-tight">JobHunter Pro</h1>
              <p className="text-xs text-muted-foreground">AI-powered job search aggregator</p>
            </div>
          </div>
          <div className="flex items-center gap-4">
            <div className="flex items-center gap-2">
              <Label htmlFor="sample-toggle" className="text-xs text-muted-foreground cursor-pointer">Sample Data</Label>
              <Switch
                id="sample-toggle"
                checked={showSampleData}
                onCheckedChange={(checked) => {
                  setShowSampleData(checked)
                  if (!checked) {
                    setSelectedJob(null)
                  }
                }}
              />
            </div>
            <Button
              variant="outline"
              size="sm"
              onClick={handleExportCSV}
              disabled={!Array.isArray(displayJobs) || displayJobs.length === 0}
              className="gap-2 rounded-xl backdrop-blur-[16px] bg-white/75 border-white/[0.18]"
            >
              <FiDownload className="w-4 h-4" />
              Export CSV
            </Button>
          </div>
        </div>

        {/* Search Form Card */}
        <Card className="backdrop-blur-[16px] bg-white/75 border border-white/[0.18] shadow-md rounded-xl">
          <CardContent className="p-6 space-y-5">
            {/* Row 1: Job Title + Location */}
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <div className="space-y-2">
                <Label htmlFor="job-title" className="text-sm font-medium flex items-center gap-1.5">
                  <FiBriefcase className="w-3.5 h-3.5 text-muted-foreground" />
                  Job Title
                </Label>
                <Input
                  id="job-title"
                  placeholder="e.g. Frontend Engineer, Data Scientist"
                  value={activeFilters.jobTitle}
                  onChange={(e) => {
                    if (showSampleData && !hasSearched) {
                      setFilters(prev => ({ ...prev, jobTitle: e.target.value }))
                      setHasSearched(false)
                    } else {
                      updateFilter('jobTitle', e.target.value)
                    }
                  }}
                  onKeyDown={(e) => { if (e.key === 'Enter') handleSearch() }}
                  className="rounded-xl bg-white/60 border-border/50 focus:bg-white transition-colors"
                />
              </div>
              <div className="space-y-2">
                <Label htmlFor="location" className="text-sm font-medium flex items-center gap-1.5">
                  <FiMapPin className="w-3.5 h-3.5 text-muted-foreground" />
                  Location
                </Label>
                <Input
                  id="location"
                  placeholder="City or Remote"
                  value={activeFilters.location}
                  onChange={(e) => {
                    if (showSampleData && !hasSearched) {
                      setFilters(prev => ({ ...prev, location: e.target.value }))
                    } else {
                      updateFilter('location', e.target.value)
                    }
                  }}
                  onKeyDown={(e) => { if (e.key === 'Enter') handleSearch() }}
                  className="rounded-xl bg-white/60 border-border/50 focus:bg-white transition-colors"
                />
              </div>
            </div>

            {/* Row 2: Remote Preference + Experience Level */}
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4 items-end">
              <div className="space-y-2">
                <Label className="text-sm font-medium flex items-center gap-1.5">
                  <FiFilter className="w-3.5 h-3.5 text-muted-foreground" />
                  Remote Preference
                </Label>
                <RemoteToggle
                  value={activeFilters.remotePreference}
                  onChange={(v) => updateFilter('remotePreference', v)}
                />
              </div>
              <div className="space-y-2">
                <Label className="text-sm font-medium">Experience Level</Label>
                <Select
                  value={activeFilters.experienceLevel}
                  onValueChange={(v) => updateFilter('experienceLevel', v as SearchFilters['experienceLevel'])}
                >
                  <SelectTrigger className="rounded-xl bg-white/60 border-border/50">
                    <SelectValue placeholder="Select level" />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="Any">Any Level</SelectItem>
                    <SelectItem value="Entry">Entry Level</SelectItem>
                    <SelectItem value="Mid">Mid Level</SelectItem>
                    <SelectItem value="Senior">Senior Level</SelectItem>
                  </SelectContent>
                </Select>
              </div>
            </div>

            {/* Row 3: Salary Range + Date Posted */}
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4 items-end">
              <div className="space-y-2">
                <Label className="text-sm font-medium flex items-center gap-1.5">
                  <FiDollarSign className="w-3.5 h-3.5 text-muted-foreground" />
                  Salary Range
                </Label>
                <div className="flex items-center gap-2">
                  <div className="relative flex-1">
                    <span className="absolute left-3 top-1/2 -translate-y-1/2 text-sm text-muted-foreground">$</span>
                    <Input
                      type="number"
                      placeholder="Min"
                      value={activeFilters.salaryMin}
                      onChange={(e) => updateFilter('salaryMin', e.target.value)}
                      className="pl-7 rounded-xl bg-white/60 border-border/50"
                    />
                  </div>
                  <span className="text-muted-foreground text-sm">-</span>
                  <div className="relative flex-1">
                    <span className="absolute left-3 top-1/2 -translate-y-1/2 text-sm text-muted-foreground">$</span>
                    <Input
                      type="number"
                      placeholder="Max"
                      value={activeFilters.salaryMax}
                      onChange={(e) => updateFilter('salaryMax', e.target.value)}
                      className="pl-7 rounded-xl bg-white/60 border-border/50"
                    />
                  </div>
                </div>
              </div>
              <div className="space-y-2">
                <Label className="text-sm font-medium flex items-center gap-1.5">
                  <FiClock className="w-3.5 h-3.5 text-muted-foreground" />
                  Date Posted
                </Label>
                <Select
                  value={activeFilters.datePosted}
                  onValueChange={(v) => updateFilter('datePosted', v as SearchFilters['datePosted'])}
                >
                  <SelectTrigger className="rounded-xl bg-white/60 border-border/50">
                    <SelectValue placeholder="Select range" />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="Any">Any Time</SelectItem>
                    <SelectItem value="24h">Last 24 Hours</SelectItem>
                    <SelectItem value="Week">Past Week</SelectItem>
                    <SelectItem value="Month">Past Month</SelectItem>
                  </SelectContent>
                </Select>
              </div>
            </div>

            {/* Row 4: Search Button */}
            <Button
              onClick={handleSearch}
              disabled={loading || (!activeFilters.jobTitle.trim())}
              className="w-full rounded-xl h-11 gap-2 text-sm font-medium shadow-md hover:shadow-lg transition-all duration-200"
            >
              {loading ? (
                <>
                  <Spinner className="w-4 h-4" />
                  Searching job platforms...
                </>
              ) : (
                <>
                  <FiSearch className="w-4 h-4" />
                  Search Jobs
                </>
              )}
            </Button>
          </CardContent>
        </Card>

        {/* Results Section */}
        <div className="space-y-4">
          {/* Results Header */}
          {(displayJobs.length > 0 || loading) && (
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-3">
                {!loading && displayJobs.length > 0 && (
                  <Badge variant="default" className="text-xs font-medium px-3 py-1 rounded-lg">
                    Found {displayTotalCount} {displayTotalCount === 1 ? 'job' : 'jobs'}
                  </Badge>
                )}
                {loading && (
                  <div className="flex items-center gap-2 text-sm text-muted-foreground">
                    <Spinner className="w-4 h-4" />
                    Searching job platforms...
                  </div>
                )}
              </div>
            </div>
          )}

          {/* Search Summary */}
          {displaySummary && !loading && (
            <Card className="backdrop-blur-[16px] bg-white/50 border border-white/[0.18] shadow-sm rounded-xl">
              <CardContent className="p-4">
                <div className="text-sm text-muted-foreground">{renderMarkdown(displaySummary)}</div>
              </CardContent>
            </Card>
          )}

          {/* Error State */}
          {error && (
            <Card className="border-destructive/30 bg-destructive/5 rounded-xl">
              <CardContent className="p-4 flex items-start gap-3">
                <FiAlertCircle className="w-5 h-5 text-destructive flex-shrink-0 mt-0.5" />
                <div className="flex-1">
                  <p className="text-sm font-medium text-destructive">Search Failed</p>
                  <p className="text-sm text-destructive/80 mt-1">{error}</p>
                </div>
                <Button
                  variant="outline"
                  size="sm"
                  onClick={handleSearch}
                  className="rounded-xl flex-shrink-0 text-xs"
                >
                  Retry
                </Button>
              </CardContent>
            </Card>
          )}

          {/* Data Table */}
          {(displayJobs.length > 0 || loading) && (
            <Card className="backdrop-blur-[16px] bg-white/75 border border-white/[0.18] shadow-md rounded-xl overflow-hidden">
              <div className="overflow-x-auto">
                <Table>
                  <TableHeader>
                    <TableRow className="hover:bg-transparent border-border/50">
                      <TableHead className="cursor-pointer select-none" onClick={() => handleSort('job_title')}>
                        <div className="flex items-center gap-1.5">
                          Job Title
                          <SortIcon field="job_title" sortField={sortField} sortDirection={sortDirection} />
                        </div>
                      </TableHead>
                      <TableHead className="cursor-pointer select-none" onClick={() => handleSort('company')}>
                        <div className="flex items-center gap-1.5">
                          Company
                          <SortIcon field="company" sortField={sortField} sortDirection={sortDirection} />
                        </div>
                      </TableHead>
                      <TableHead className="cursor-pointer select-none" onClick={() => handleSort('location')}>
                        <div className="flex items-center gap-1.5">
                          Location
                          <SortIcon field="location" sortField={sortField} sortDirection={sortDirection} />
                        </div>
                      </TableHead>
                      <TableHead className="cursor-pointer select-none" onClick={() => handleSort('salary')}>
                        <div className="flex items-center gap-1.5">
                          Salary
                          <SortIcon field="salary" sortField={sortField} sortDirection={sortDirection} />
                        </div>
                      </TableHead>
                      <TableHead className="cursor-pointer select-none" onClick={() => handleSort('posted')}>
                        <div className="flex items-center gap-1.5">
                          Posted
                          <SortIcon field="posted" sortField={sortField} sortDirection={sortDirection} />
                        </div>
                      </TableHead>
                      <TableHead className="cursor-pointer select-none" onClick={() => handleSort('source')}>
                        <div className="flex items-center gap-1.5">
                          Source
                          <SortIcon field="source" sortField={sortField} sortDirection={sortDirection} />
                        </div>
                      </TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {loading ? (
                      <SkeletonRows />
                    ) : (
                      Array.isArray(sortedJobs) && sortedJobs.map((job, index) => (
                        <TableRow
                          key={`${job?.job_title ?? ''}-${job?.company ?? ''}-${index}`}
                          className="cursor-pointer transition-colors hover:bg-primary/5"
                          onClick={() => setSelectedJob(job)}
                        >
                          <TableCell>
                            <div className="flex items-center gap-2">
                              <span className="font-medium text-foreground text-sm">{job?.job_title ?? 'N/A'}</span>
                              {job?.url && (
                                <a
                                  href={job.url}
                                  target="_blank"
                                  rel="noopener noreferrer"
                                  onClick={(e) => e.stopPropagation()}
                                  className="text-muted-foreground hover:text-primary transition-colors"
                                >
                                  <FiExternalLink className="w-3.5 h-3.5" />
                                </a>
                              )}
                            </div>
                          </TableCell>
                          <TableCell>
                            <div className="flex items-center gap-1.5">
                              <BsBuilding className="w-3.5 h-3.5 text-muted-foreground flex-shrink-0" />
                              <span className="text-sm">{job?.company ?? 'N/A'}</span>
                            </div>
                          </TableCell>
                          <TableCell>
                            <div className="flex items-center gap-1.5">
                              <FiMapPin className="w-3.5 h-3.5 text-muted-foreground flex-shrink-0" />
                              <span className="text-sm">{job?.location ?? 'N/A'}</span>
                            </div>
                          </TableCell>
                          <TableCell>
                            <span className="text-sm font-medium text-accent">{job?.salary ?? 'N/A'}</span>
                          </TableCell>
                          <TableCell>
                            <span className="text-sm text-muted-foreground">{job?.posted ?? 'N/A'}</span>
                          </TableCell>
                          <TableCell>
                            <Badge variant="outline" className="text-xs font-normal">{job?.source ?? 'N/A'}</Badge>
                          </TableCell>
                        </TableRow>
                      ))
                    )}
                  </TableBody>
                </Table>
              </div>
            </Card>
          )}

          {/* Job Detail Panel */}
          {selectedJob && (
            <JobDetailPanel job={selectedJob} onClose={() => setSelectedJob(null)} />
          )}

          {/* Empty State */}
          {!loading && displayJobs.length === 0 && !error && (
            <Card className="backdrop-blur-[16px] bg-white/60 border border-white/[0.18] shadow-sm rounded-xl">
              <CardContent className="py-16 flex flex-col items-center justify-center text-center">
                <div className="w-14 h-14 rounded-2xl bg-secondary flex items-center justify-center mb-4">
                  <FiSearch className="w-6 h-6 text-muted-foreground" />
                </div>
                <h3 className="text-base font-medium text-foreground mb-1.5">
                  {hasSearched ? 'No jobs found' : 'Ready to search'}
                </h3>
                <p className="text-sm text-muted-foreground max-w-sm">
                  {hasSearched
                    ? 'Try adjusting your search filters or broadening your criteria to find more results.'
                    : 'Enter your search criteria above to find jobs across multiple platforms. Toggle "Sample Data" to see an example.'}
                </p>
              </CardContent>
            </Card>
          )}
        </div>

        {/* Agent Info */}
        <AgentInfoSection isActive={loading} />
      </div>
    </div>
  )
}
