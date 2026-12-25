import "./Feed.css";
import { useState } from "react";
import { useEffect } from "react";
import CreatePost from "./CreatePost.jsx";
import SuggestedConnections from "../connections/SuggestedConnections";
import { ThumbsUp,ChevronUp, ChevronDown } from "lucide-react";
import { useNavigate } from "react-router-dom";
import { postAPI, userAPI } from "../../services/api";
import { Bot } from "lucide-react";
import ReactMarkdown from "react-markdown";
import remarkGfm from "remark-gfm";

export default function Feed() {
    const [posts,setPosts] = useState([])
    const [loading,setLoading] = useState(true)
    const [error, setError] = useState("")
    const [currentUserId, setCurrentUserId] = useState("");
    const [commentInputs, setCommentInputs] = useState({});
    const [expandedComments, setExpandedComments] = useState({});
    const [commentLoading, setCommentLoading] = useState({});
    const [hasMore, setHasMore] = useState(false);
    const [nextCursor, setNextCursor] = useState(null);
    const [loadingMore, setLoadingMore] = useState(false);

    const navigate = useNavigate();


    useEffect(()=>{
        const fetchPosts = async () =>{
            try{
                let response = await postAPI.get("/")
                // console.log(response)
                setPosts(response.data.posts)
                setHasMore(response.data.hasMore)
                setNextCursor(response.data.nextCursor)
            }catch(error){
                console.error("Failed to fetch posts:", error);
                setError("Could not load posts")
            }finally{
                setLoading(false)
            }
        }

        fetchPosts();
    },[])

    useEffect(() => {
        const fetchCurrentUser = async () => {
            try {
                const response = await userAPI.get("/me");
                console.log(response.data)
                setCurrentUserId(response.data.user.id);
            } catch (error) {
                console.error("Could not fetch current user:", error);
            }
        };

        fetchCurrentUser();
    }, []);

    const loadMorePosts = async () =>{
        if(!hasMore || !nextCursor || loadingMore) return;

        try{
            setLoadingMore(true)

            const response = await postAPI.get("/",{
                params: nextCursor
            })

            setPosts(prev=> [...prev, ...response.data.posts])
            setHasMore(response.data.hasMore);
            setNextCursor(response.data.nextCursor);
        }catch (error) {
            console.error("Failed to load more posts:", error);
        } finally {
            setLoadingMore(false);
        }
    }

    const handleLike = async (postId)=>{
        if (sessionStorage.getItem("isLogin") !== "true") {
            navigate("/login");
            return;
        }
        try{
            const response = await postAPI.patch(`/${postId}/like`)

            setPosts((prevPosts)=>
                prevPosts.map((post)=>
                    post._id === postId
                    ?{
                        ...post,
                        likes: response.data.likes
                    }:
                    post
                )
            )
        }catch (error) {
            console.error("Failed to like post:", error);
            setError("Could not like the post. Please try again.");
        }
    }

    const handleComment = async (postId)=>{
        if (sessionStorage.getItem("isLogin") !== "true") {
            navigate("/login");
            return;
        }
        const text = commentInputs[postId]?.trim();

        if (!text) return;

        setCommentLoading(prev => ({
            ...prev,
            [postId]: true
        }));

        try{
            const response = await postAPI.post(`/${postId}/comments`,{
                text
            })

            setPosts((prevPosts) =>
                prevPosts.map((post) =>
                    post._id === postId
                        ? {
                            ...post,
                            comments: response.data.comments
                        }
                        : post
                )
            );

            setCommentInputs((prev) => ({
                ...prev,
                [postId]: ""
            }));
        }catch (error) {
            console.error("Failed to add comment:", error);
            setError(
                error.response?.data?.message || "Could not add comment."
            );
            setCommentLoading(prev => ({
                ...prev,
                [postId]: false
            }));
        }finally {
            setCommentLoading(prev => ({
                ...prev,
                [postId]: false
            }));
        }
    }

    const handleDeleteComment = async (postId, commentId)=>{
        if (sessionStorage.getItem("isLogin") !== "true") {
            navigate("/login");
            return;
        }
        try{
            const response = await postAPI.delete(`/${postId}/comments/${commentId}`)

            setPosts((prevPosts) => {
                return prevPosts.map((item) => {
                    if (item._id === postId) {
                        return {
                            ...item,
                            comments: response.data.comments
                        };
                    }

                    return item;
                });
        })
        }catch(error){
            console.error("Failed to delete comment",error)
            setError(error.response?.data?.message || "Could not delete comment.")
        }
    }
    return (
        <div className="feed-container">

            <div className="feed-page">
                <main className="feed-main">
                    <CreatePost 
                        onPostCreated={(post)=>setPosts([post,...posts])}
                    />

                    {loading && <p>Loading posts</p>}
                    {error && <p>{error}</p>}

                    {!loading && !error && posts.length === 0 && (
                        <p>No posts yet. Create the first one!</p>
                    )}

                    {posts.map((post) => (
                        <article className="post-card" key={post._id}>

                            <button className="viewFull" onClick={()=> navigate(`/posts/${post._id}`)}>Full view the post</button>

                            <div className="post-author">
                                <img
                                    src={post.author?.profilePicture || "/default-avatar.png"}
                                    alt="Profile"
                                    className="post-author-avatar"
                                />

                                <div className="post-author-info">
                                    <strong>
                                    {post.author?.name || post.author?.username || "PeerPath member"}
                                    </strong>
                                    <small>Posted by</small>
                                </div>
                                </div>
                            <ReactMarkdown remarkPlugins={[remarkGfm]}>
                                {post.content}
                            </ReactMarkdown>

                            {post.image && (
                                <img
                                    src={post.image}
                                    alt="Post"
                                    className="post-image"
                                />
                            )}

                            <div className="post-actions">
                                {(() => {
                                    const likes = post.likes || [];

                                    const isLiked = likes.some(
                                        (id) => String(id._id || id) === String(currentUserId)
                                    )

                                    return (
                                        <>
                                            <button
                                                className={`like-button ${isLiked ? "liked" : ""}`}
                                                onClick={() => handleLike(post._id)}
                                            >
                                                <ThumbsUp size={18} />
                                                {isLiked ? "Liked" : "Like"}
                                            </button>

                                            <span>{likes.length} likes</span>
                                        </>
                                    );
                                })()}
                            </div>

                           <div className="post-comments">

                            <div className="comment-input-row">
                                    <input
                                        type="text"
                                        placeholder="Write a comment..."
                                        value={commentInputs[post._id] || ""}
                                        onChange={(e) =>
                                            setCommentInputs((prev) => ({
                                                ...prev,
                                                [post._id]: e.target.value
                                            }))
                                        }
                                    />

                                    <button
                                        disabled={!commentInputs[post._id]?.trim() || !!commentLoading[post._id]}
                                        onClick={() => handleComment(post._id)}
                                    >
                                        {commentLoading[post._id] ? "Commenting..." : "Comment"}
                                    </button>
                                </div>

                                <button
                                    className="toggle-comments"
                                    onClick={() =>
                                        setExpandedComments((prev) => ({
                                            ...prev,
                                            [post._id]: !prev[post._id]
                                        }))
                                    }
                                >
                                    <span>Comments ({(post.comments || []).length})</span>

                                    {expandedComments[post._id] ? (
                                        <ChevronUp size={20} />
                                    ) : (
                                        <ChevronDown size={20} />
                                    )}
                                </button>
                                
    

                                {/* Only the existing comments expand/collapse */}
                                {expandedComments[post._id] && (
                                    (post.comments || []).map((comment) => (
                                        <div className="comment-item" key={comment._id}>
                                            <img
                                                src={
                                                    comment.author?.profilePicture ||
                                                    "/default-avatar.png"
                                                }
                                                alt="Profile"
                                                className="comment-avatar"
                                            />

                                            <div>
                                                <strong>
                                                    {comment.author?.name ||
                                                        comment.author?.username ||
                                                        "PeerPath member"}
                                                </strong>
                                                <p>{comment.text}</p>
                                            </div>

                                            {String (comment.author?._id ||  comment.author) === String(currentUserId) && (
                                                <button className="delete-comment-button" onClick={()=> handleDeleteComment(post._id,comment._id)}>
                                                    Delete
                                                </button>
                                            )}
                                        </div>
                                    ))
                                )}
                            </div>
                            <small>
                                {new Date(post.createdAt).toLocaleString()}
                            </small>
                        </article>
                    ))}
                    {hasMore && (
                        <button
                            className="load-more-btn"
                            onClick={loadMorePosts}
                            disabled={loadingMore}
                        >
                            {loadingMore ? "Loading..." : "Load More"}
                        </button>
                    )}
                </main>

                <aside className="feed-sidebar">
                    <SuggestedConnections />
                </aside>
            </div>
            <button
                className="ai-chat-float"
                onClick={() => navigate("/ai-chat")}
                aria-label="Open PeerPath AI"
            >
                <Bot size={26} />
            </button>
        </div>
    );
}
