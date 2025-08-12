import React, { useState, useEffect } from 'react'
import { useAuth } from '@/contexts/AuthContext'
import { useNavigate } from '@tanstack/react-router'
import { supabase, Website } from '@/lib/supabase'
import { Button } from '@/components/ui/button'
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle, DialogTrigger } from '@/components/ui/dialog'
import { Plus, Globe, LogOut, User, Calendar, ExternalLink, Trash2 } from 'lucide-react'
import { showSuccess, showError } from '@/lib/toast'

export default function UserDashboard() {
  const { user, signOut } = useAuth()
  const navigate = useNavigate()
  const [websites, setWebsites] = useState<Website[]>([])
  const [loading, setLoading] = useState(true)
  const [createModalOpen, setCreateModalOpen] = useState(false)
  const [websiteName, setWebsiteName] = useState('')
  const [websiteDescription, setWebsiteDescription] = useState('')
  const [creating, setCreating] = useState(false)

  const sanitizeNameForSubdomain = (raw: string | null | undefined): string => {
    const cleaned = (raw || '').toLowerCase().replace(/[^a-z0-9]+/g, '')
    return cleaned.slice(0, 24) || 'user'
  }

  const shortHash = (input: string): string => {
    // djb2 hash → unsigned → base36 → 4 chars
    let hash = 5381
    for (let i = 0; i < input.length; i++) {
      hash = ((hash << 5) + hash) + input.charCodeAt(i)
      hash |= 0
    }
    const positive = hash >>> 0
    return positive.toString(36).slice(0, 4)
  }

  const buildDeterministicSubdomain = (base: string, uniqueSeed: string): string => {
    const suffix = shortHash(uniqueSeed)
    return `${base}${suffix}`
  }

  const generateUniqueWebsiteUrl = async (baseName: string, uniqueSeed: string): Promise<string> => {
    const base = sanitizeNameForSubdomain(baseName)
    // First try deterministic slug based on user seed
    const deterministicSub = buildDeterministicSubdomain(base, uniqueSeed)
    let candidate = `https://${deterministicSub}.maninfini.com`
    const { data: data0, error: error0 } = await supabase
      .from('websites')
      .select('id')
      .eq('url', candidate)
      .limit(1)

    if (error0) {
      console.error('Error checking subdomain uniqueness:', error0)
      return candidate
    }
    if (!data0 || data0.length === 0) return candidate

    // If collision, try a few randomized suffixes appended
    for (let i = 0; i < 5; i++) {
      const rand = Math.floor(100 + Math.random() * 900) // 3-digit 100-999
      const sub = `${base}${shortHash(uniqueSeed)}${rand}`
      candidate = `https://${sub}.maninfini.com`
      const { data: d2, error: e2 } = await supabase
        .from('websites')
        .select('id')
        .eq('url', candidate)
        .limit(1)
      if (e2) {
        console.error('Error checking subdomain uniqueness (retry):', e2)
        return candidate
      }
      if (!d2 || d2.length === 0) return candidate
    }
    // Final fallback with timestamp chunk
    const fallback = `https://${base}${shortHash(uniqueSeed)}${Date.now() % 10000}.maninfini.com`
    return fallback
  }

  useEffect(() => {
    if (!user) {
      navigate({ to: '/login' })
      return
    }
    fetchWebsites()
  }, [user, navigate])

  const fetchWebsites = async () => {
    if (!user) return
    
    try {
      const { data, error } = await supabase
        .from('websites')
        .select('*')
        .eq('user_id', user.id)
        .order('created_at', { ascending: false })

      if (error) {
        console.error('Error fetching websites:', error)
        showError('Failed to load websites')
        return
      }

      setWebsites(data || [])
    } catch (error) {
      console.error('Error fetching websites:', error)
      showError('Failed to load websites')
    } finally {
      setLoading(false)
    }
  }

  const handleCreateWebsite = async () => {
    if (!user) return
    
    if (!websiteName.trim()) {
      showError('Website name is required')
      return
    }

    // Check if user already has a website
    if (websites.length > 0) {
      showError('You can only create one website per account')
      return
    }

    setCreating(true)
    try {
      const displayName = user?.name || 'user'
      const url = await generateUniqueWebsiteUrl(displayName, user.id)
      const { data, error } = await supabase
        .from('websites')
        .insert({
          user_id: user.id,
          name: websiteName.trim(),
          url,
          description: websiteDescription.trim() || null,
          status: 'active'
        })
        .select()
        .single()

      if (error) {
        console.error('Error creating website:', error)
        showError('Failed to create website')
        return
      }

      setWebsites([data])
      setCreateModalOpen(false)
      setWebsiteName('')
      setWebsiteDescription('')
      showSuccess('Website created successfully!')
    } catch (error) {
      console.error('Error creating website:', error)
      showError('Failed to create website')
    } finally {
      setCreating(false)
    }
  }

  const handleDeleteWebsite = async (websiteId: string) => {
    if (!confirm('Are you sure you want to delete this website? This action cannot be undone.')) {
      return
    }

    try {
      const { error } = await supabase
        .from('websites')
        .delete()
        .eq('id', websiteId)

      if (error) {
        console.error('Error deleting website:', error)
        showError('Failed to delete website')
        return
      }

      setWebsites(websites.filter(site => site.id !== websiteId))
      showSuccess('Website deleted successfully')
    } catch (error) {
      console.error('Error deleting website:', error)
      showError('Failed to delete website')
    }
  }

  const handleSignOut = async () => {
    await signOut()
    navigate({ to: '/login' })
  }

  if (loading) {
    return (
      <div className="min-h-screen bg-gray-50 flex items-center justify-center">
        <div className="text-center">
          <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-blue-600 mx-auto mb-4"></div>
          <p className="text-gray-600">Loading your dashboard...</p>
        </div>
      </div>
    )
  }

  return (
    <div className="min-h-screen bg-gray-50">
      {/* Header */}
      <header className="bg-white shadow-sm border-b">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="flex justify-between items-center h-16">
            <div className="flex items-center space-x-4">
              <img 
                src="/assets/manlogo.png" 
                alt="Dyad Logo" 
                className="h-8 w-auto"
              />
              <h1 className="text-xl font-semibold text-gray-900">Dyad Dashboard</h1>
            </div>
            <div className="flex items-center space-x-4">
              <div className="flex items-center space-x-2 text-sm text-gray-600">
                <User className="h-4 w-4" />
                <span>{user?.name}</span>
                <span className="text-gray-400">•</span>
                <span>+91 {user?.phone_number}</span>
              </div>
              <Button
                variant="outline"
                onClick={handleSignOut}
                className="flex items-center gap-2"
              >
                <LogOut className="h-4 w-4" />
                Sign Out
              </Button>
            </div>
          </div>
        </div>
      </header>

      {/* Main Content */}
      <main className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8">
        {/* Welcome Section */}
        <div className="mb-8">
          <h2 className="text-2xl font-bold text-gray-900 mb-2">
            Welcome back, {user?.name}!
          </h2>
          <p className="text-gray-600">
            Create and manage your AI-powered website with ease.
          </p>
        </div>

        {/* Websites Section */}
        <div className="mb-8">
          <div className="flex justify-between items-center mb-6">
            <h3 className="text-lg font-semibold text-gray-900">Your Website</h3>
            {websites.length === 0 && (
              <Dialog open={createModalOpen} onOpenChange={setCreateModalOpen}>
                <DialogTrigger asChild>
                  <Button className="flex items-center gap-2 bg-blue-600 hover:bg-blue-700">
                    <Plus className="h-4 w-4" />
                    Create Website
                  </Button>
                </DialogTrigger>
                <DialogContent>
                  <DialogHeader>
                    <DialogTitle>Create Your Website</DialogTitle>
                    <DialogDescription>
                      You can create one website per account. Make it count!
                    </DialogDescription>
                  </DialogHeader>
                  <div className="space-y-4">
                    <div>
                      <Label htmlFor="website-name">Website Name *</Label>
                      <Input
                        id="website-name"
                        placeholder="My Awesome Website"
                        value={websiteName}
                        onChange={(e) => setWebsiteName(e.target.value)}
                      />
                    </div>
                    <div>
                      <Label htmlFor="website-description">Description (Optional)</Label>
                      <Input
                        id="website-description"
                        placeholder="A brief description of your website"
                        value={websiteDescription}
                        onChange={(e) => setWebsiteDescription(e.target.value)}
                      />
                    </div>
                  </div>
                  <DialogFooter>
                    <Button
                      variant="outline"
                      onClick={() => setCreateModalOpen(false)}
                      disabled={creating}
                    >
                      Cancel
                    </Button>
                    <Button
                      onClick={handleCreateWebsite}
                      disabled={creating || !websiteName.trim()}
                      className="bg-blue-600 hover:bg-blue-700"
                    >
                      {creating ? 'Creating...' : 'Create Website'}
                    </Button>
                  </DialogFooter>
                </DialogContent>
              </Dialog>
            )}
          </div>

          {/* Website Cards */}
          {websites.length === 0 ? (
            <Card className="text-center py-12">
              <CardContent>
                <Globe className="h-16 w-16 text-gray-400 mx-auto mb-4" />
                <h3 className="text-lg font-semibold text-gray-900 mb-2">
                  No website created yet
                </h3>
                <p className="text-gray-600 mb-6">
                  Create your first AI-powered website and start building your online presence.
                </p>
                <Dialog open={createModalOpen} onOpenChange={setCreateModalOpen}>
                  <DialogTrigger asChild>
                    <Button className="bg-blue-600 hover:bg-blue-700">
                      <Plus className="h-4 w-4 mr-2" />
                      Create Your Website
                    </Button>
                  </DialogTrigger>
                  <DialogContent>
                    <DialogHeader>
                      <DialogTitle>Create Your Website</DialogTitle>
                      <DialogDescription>
                        You can create one website per account. Make it count!
                      </DialogDescription>
                    </DialogHeader>
                    <div className="space-y-4">
                      <div>
                        <Label htmlFor="website-name">Website Name *</Label>
                        <Input
                          id="website-name"
                          placeholder="My Awesome Website"
                          value={websiteName}
                          onChange={(e) => setWebsiteName(e.target.value)}
                        />
                      </div>
                      <div>
                        <Label htmlFor="website-description">Description (Optional)</Label>
                        <Input
                          id="website-description"
                          placeholder="A brief description of your website"
                          value={websiteDescription}
                          onChange={(e) => setWebsiteDescription(e.target.value)}
                        />
                      </div>
                    </div>
                    <DialogFooter>
                      <Button
                        variant="outline"
                        onClick={() => setCreateModalOpen(false)}
                        disabled={creating}
                      >
                        Cancel
                      </Button>
                      <Button
                        onClick={handleCreateWebsite}
                        disabled={creating || !websiteName.trim()}
                        className="bg-blue-600 hover:bg-blue-700"
                      >
                        {creating ? 'Creating...' : 'Create Website'}
                      </Button>
                    </DialogFooter>
                  </DialogContent>
                </Dialog>
              </CardContent>
            </Card>
          ) : (
            <div className="grid gap-6 md:grid-cols-2 lg:grid-cols-3">
              {websites.map((website) => (
                <Card key={website.id} className="hover:shadow-lg transition-shadow">
                  <CardHeader>
                    <div className="flex justify-between items-start">
                      <div>
                        <CardTitle className="text-lg">{website.name}</CardTitle>
                        {website.description && (
                          <CardDescription className="mt-1">
                            {website.description}
                          </CardDescription>
                        )}
                      </div>
                      <Button
                        variant="ghost"
                        size="sm"
                        onClick={() => handleDeleteWebsite(website.id)}
                        className="text-red-600 hover:text-red-700 hover:bg-red-50"
                      >
                        <Trash2 className="h-4 w-4" />
                      </Button>
                    </div>
                  </CardHeader>
                  <CardContent>
                    <div className="space-y-3">
                      <div className="flex items-center gap-2 text-sm text-gray-600">
                        <Calendar className="h-4 w-4" />
                        Created {new Date(website.created_at).toLocaleDateString()}
                      </div>
                      <div className="flex items-center gap-2 text-sm">
                        <div className={`h-2 w-2 rounded-full ${
                          website.status === 'active' ? 'bg-green-500' : 'bg-gray-400'
                        }`} />
                        <span className="capitalize">{website.status}</span>
                      </div>
                      {website.url && (
                        <div className="flex items-center gap-2">
                          <Button
                            variant="outline"
                            size="sm"
                            className="flex items-center gap-2"
                            onClick={() => window.open(website.url, '_blank')}
                          >
                            <ExternalLink className="h-3 w-3" />
                            Visit Site
                          </Button>
                        </div>
                      )}
                    </div>
                  </CardContent>
                </Card>
              ))}
            </div>
          )}
        </div>

        {/* Limitation Notice */}
        {websites.length > 0 && (
          <Card className="bg-blue-50 border-blue-200">
            <CardContent className="pt-6">
              <div className="flex items-start gap-3">
                <div className="bg-blue-100 rounded-full p-2">
                  <Globe className="h-4 w-4 text-blue-600" />
                </div>
                <div>
                  <h4 className="font-semibold text-blue-900 mb-1">Website Limit Reached</h4>
                  <p className="text-blue-700 text-sm">
                    You've reached the limit of one website per account. If you need to create a new website, 
                    please delete your existing one first.
                  </p>
                </div>
              </div>
            </CardContent>
          </Card>
        )}
      </main>
    </div>
  )
}