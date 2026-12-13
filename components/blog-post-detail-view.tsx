"use client"

import { useState } from "react"
import { Button } from "@/components/ui/button"
import { Card, CardContent } from "@/components/ui/card"
import { Badge } from "@/components/ui/badge"
import { Avatar, AvatarFallback } from "@/components/ui/avatar"
import { Calendar, Clock, Heart, MessageCircle, ArrowLeft, Eye, Bookmark } from "lucide-react"
import Image from "next/image"
import Link from "next/link"
import type { BlogPost } from "@/lib/database"
import type { SupportedLocale } from "@/lib/site-config"
import {
  FacebookShareButton,
  TwitterShareButton,
  LinkedinShareButton,
  WhatsappShareButton,
  FacebookIcon,
  TwitterIcon,
  LinkedinIcon,
  WhatsappIcon,
} from "react-share"

export function BlogPostDetailView({
  post: initialPost,
  relatedPosts,
  locale,
  shareUrl,
}: {
  post: BlogPost
  relatedPosts: BlogPost[]
  locale: SupportedLocale
  shareUrl: string
}) {
  const [post, setPost] = useState<BlogPost>(initialPost)
  const [liked, setLiked] = useState(false)

  const handleLike = async () => {
    if (liked) return
    try {
      const response = await fetch(`/api/blog/like`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ id: post.id }),
      })
      if (response.ok) {
        setPost((prev) => ({ ...prev, likes: (prev.likes || 0) + 1 }))
        setLiked(true)
      }
    } catch {
      // ignore
    }
  }

  const authorInitials = (post.author || "Azul")
    .split(" ")
    .map((n) => n[0])
    .join("")
    .slice(0, 2)

  return (
    <div className="min-h-screen bg-gray-50">
      {/* Breadcrumb */}
      <div className="bg-white border-b">
        <div className="container mx-auto px-4 py-4">
          <div className="flex items-center space-x-2 text-sm text-gray-600">
            <Link href={`/${locale}`} className="hover:text-purple-600">
              Home
            </Link>
            <span>/</span>
            <Link href={`/${locale}/blog`} className="hover:text-purple-600">
              Blog
            </Link>
            <span>/</span>
            <span className="text-gray-900 truncate max-w-xs">{post.title}</span>
          </div>
        </div>
      </div>

      <div className="container mx-auto px-4 py-8">
        <div className="max-w-4xl mx-auto">
          {/* Back Button */}
          <Link href={`/${locale}/blog`} className="inline-flex items-center text-purple-600 hover:text-purple-700 mb-8">
            <ArrowLeft className="h-4 w-4 mr-2" />
            Back to Blog
          </Link>

          {/* Article Header */}
          <div className="bg-white rounded-2xl shadow-lg overflow-hidden mb-8">
            <div className="relative">
              <Image
                src={post.image || "/abouthero.png"}
                alt={post.title}
                width={1200}
                height={600}
                className="w-full h-64 md:h-96 object-cover"
                priority
              />
              <div className="absolute inset-0 bg-gradient-to-t from-black/70 via-black/30 to-transparent" />
              <div className="absolute bottom-6 left-6 right-6">
                <div className="flex items-center space-x-2 mb-4">
                  <Badge className="bg-purple-600 text-white">{post.category}</Badge>
                  {post.featured && <Badge className="bg-yellow-500 text-white">Featured</Badge>}
                </div>
                <h1 className="text-2xl md:text-4xl font-bold text-white mb-3">{post.title}</h1>
                <p className="text-base md:text-lg text-gray-200 leading-relaxed line-clamp-2">{post.excerpt}</p>
              </div>
            </div>

            <div className="p-6 md:p-8">
              {/* Author and Meta Info */}
              <div className="flex flex-col md:flex-row md:items-center justify-between mb-8 pb-8 border-b">
                <div className="flex items-center space-x-4 mb-4 md:mb-0">
                  <Avatar className="w-12 h-12">
                    <AvatarFallback className="bg-purple-100 text-purple-600 font-semibold">
                      {authorInitials}
                    </AvatarFallback>
                  </Avatar>
                  <div>
                    <div className="font-semibold text-gray-900">{post.author}</div>
                    <div className="text-sm text-gray-600">{post.author_role}</div>
                  </div>
                </div>

                <div className="flex flex-wrap items-center gap-6 text-sm text-gray-600">
                  <div className="flex items-center">
                    <Calendar className="h-4 w-4 mr-1" />
                    {new Date(post.publish_date).toLocaleDateString()}
                  </div>
                  <div className="flex items-center">
                    <Clock className="h-4 w-4 mr-1" />
                    {post.read_time}
                  </div>
                  <div className="flex items-center">
                    <Eye className="h-4 w-4 mr-1" />
                    {(post.views || 0).toLocaleString()}
                  </div>
                </div>
              </div>

              {/* Social Actions */}
              <div className="flex flex-wrap items-center justify-between gap-4 mb-8">
                <div className="flex flex-wrap items-center gap-3">
                  <Button
                    variant="outline"
                    size="sm"
                    onClick={handleLike}
                    disabled={liked}
                    className={liked ? "bg-pink-50 border-pink-200 text-pink-600" : ""}
                  >
                    <Heart className={`h-4 w-4 mr-2 ${liked ? "fill-current" : ""}`} />
                    {post.likes} {liked ? "Liked!" : "Like"}
                  </Button>
                  <Button variant="outline" size="sm">
                    <MessageCircle className="h-4 w-4 mr-2" />
                    {post.comments} Comments
                  </Button>
                  <div className="flex items-center space-x-2">
                    <FacebookShareButton url={shareUrl} hashtag="#AzulGlobalTrade">
                      <FacebookIcon size={32} round />
                    </FacebookShareButton>
                    <TwitterShareButton url={shareUrl} title={post.title}>
                      <TwitterIcon size={32} round />
                    </TwitterShareButton>
                    <LinkedinShareButton url={shareUrl} title={post.title}>
                      <LinkedinIcon size={32} round />
                    </LinkedinShareButton>
                    <WhatsappShareButton url={shareUrl} title={post.title}>
                      <WhatsappIcon size={32} round />
                    </WhatsappShareButton>
                  </div>
                </div>
                <Button variant="outline" size="sm">
                  <Bookmark className="h-4 w-4 mr-2" />
                  Save
                </Button>
              </div>

              {/* Tags */}
              {post.tags && post.tags.length > 0 && (
                <div className="flex flex-wrap gap-2 mb-8">
                  {post.tags.map((tag, index) => (
                    <Badge key={index} variant="secondary" className="text-xs">
                      #{tag}
                    </Badge>
                  ))}
                </div>
              )}

              {/* Article Content */}
              <div
                className="prose prose-lg max-w-none prose-headings:text-gray-900 prose-p:text-gray-700 prose-p:leading-relaxed prose-a:text-purple-600 prose-a:no-underline hover:prose-a:underline prose-strong:text-gray-900 prose-ul:text-gray-700 prose-ol:text-gray-700"
                dangerouslySetInnerHTML={{ __html: post.content }}
              />
            </div>
          </div>

          {/* Author Bio Card */}
          <Card className="mb-8">
            <CardContent className="p-6">
              <div className="flex items-start space-x-4">
                <Avatar className="w-16 h-16">
                  <AvatarFallback className="bg-purple-100 text-purple-600 font-semibold text-lg">
                    {authorInitials}
                  </AvatarFallback>
                </Avatar>
                <div className="flex-1">
                  <h3 className="text-xl font-semibold text-gray-900 mb-1">{post.author}</h3>
                  <p className="text-purple-600 font-medium mb-2">{post.author_role}</p>
                </div>
              </div>
            </CardContent>
          </Card>

          {/* Related Articles */}
          <Card>
            <CardContent className="p-6">
              <h3 className="text-2xl font-bold text-gray-900 mb-6">Related Articles</h3>
              <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
                {relatedPosts.length > 0 ? (
                  relatedPosts.map((relatedPost) => (
                    <Link key={relatedPost.id} href={`/${locale}/blog/${relatedPost.slug}`}>
                      <Card className="group hover:shadow-lg transition-shadow h-full">
                        <CardContent className="p-0">
                          <Image
                            src={relatedPost.image || "/abouthero.png"}
                            alt={relatedPost.title}
                            width={400}
                            height={200}
                            className="w-full h-40 object-cover"
                          />
                          <div className="p-4">
                            <h4 className="font-semibold text-gray-900 group-hover:text-purple-600 line-clamp-2">
                              {relatedPost.title}
                            </h4>
                            <p className="text-sm text-gray-600 mt-2">
                              {new Date(relatedPost.publish_date).toLocaleDateString()}
                            </p>
                          </div>
                        </CardContent>
                      </Card>
                    </Link>
                  ))
                ) : (
                  <div className="text-center text-gray-500 col-span-full">
                    <p>No related articles found.</p>
                  </div>
                )}
              </div>
            </CardContent>
          </Card>
        </div>
      </div>
    </div>
  )
}
