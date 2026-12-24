import User from "../models/User.js";
import Connection from "../models/Connection.js";
import { StatusCodes } from "http-status-codes";
import passport from "passport";
import express from "express";
import jwt from "jsonwebtoken";

export const getMe = (req,res)=>{
    const user = req.user
        res.status(StatusCodes.OK).json({
            user: {
                id: user._id,
                username: user.username,
                name: user.name || "",
                headline: user.headline || "",
                location: user.location || "",
                bio: user.bio || "",
                skills: user.skills || [],
                education: user.education || "",
                website: user.website || "",
                profilePicture: user.profilePicture || ""
            }
        });
}

export const updateMe = async(req,res)=>{
    try{
        const {name, headline, location, bio, skills, education, website} = req.body || {}

        const updateUser = await User.findByIdAndUpdate(
            req.user?.id,
            {name, headline, location, bio, skills, education, website},
            {new:true, runValidators:true}
        )

        res.json({
            message: "profile Updated sucessfully",
            user: updateUser
        })
    }catch(error){
        res.status(500).json({
            message: "failed to update profile"
        })
    }
}

export const updateProfilePicture = async(req,res)=>{
    try{
        if(!req.file){
            return res.status(StatusCodes.BAD_REQUEST).json({
                message: "Please select a profile picture"
            })
        }

        req.user.profilePicture = req.file.path
        await req.user.save()

        res.status(StatusCodes.OK).json({
            message: "Profile picture updated successfully",
            profilePicture: req.user.profilePicture
        })
    }catch(error){
        console.error("Profile picture upload failed:", error);

        res.status(500).json({
            message: "Unable to update profile picture"
        });
    }
}

export const getUsers = async(req,res)=>{
    try{
        const connections = await Connection.find({
            status: 'accepted',
            $or: [
                {sender: req.user._id},
                {receiver: req.user._id}
            ]
        })

        const connectedIds = connections.map((connection) =>
            String(
                String(connection.sender) === String(req.user._id)
                ? connection.receiver
                : connection.sender
            )
            );

        const users = await User.find({
            _id: { $nin: [req.user._id, ...connectedIds]}
    })

        return res.status(StatusCodes.OK).json({users})
    }catch(error){
        console.error("Fetch users failed", error)

        return res.status(StatusCodes.BAD_REQUEST).json({
            message: "Unable to fetch users"
        })
    }
}

export const registerUser = async(req, res, next)=>{
    try{
        const {username, password,name, headline, location} = req.body || {}
        if(!username || !password){
            return res.status(StatusCodes.BAD_REQUEST).json({
                message: "username and passport are required"
            })
        }

        const newUser = new User({username,
            name: name || "",
            headline: headline || "",
            location: location || ""
        })

        const registeredUser = await User.register(
            newUser,password
        )

        req.login(registeredUser,(err)=>{
            if(err){
                return next(err)
            }

            req.session.save((saveErr) => {
                if (saveErr) return next(saveErr);

                return res.status(StatusCodes.CREATED).json({
                    message: "Registered successfully",
                    user: {
                        id: registeredUser._id,
                        username: registeredUser.username
                    }
            })
        });
        })
    }catch(error){
        if( error.name === "UserExistsError" ||
            error.name === "MongoServerError" ||
            error.code === 11000){
            return res.status(StatusCodes.CONFLICT).json({
                message:"Username already exists"
            })
        }
        next(error)
    }
}

export const loginUser = (req,res,next)=>{
    const { username, password } = req.body || {};
    
    if (!username || !password) {
        return res.status(400).json({
            message: "Username and password are required"
        });
    }
    passport.authenticate("local", (err, user, info) => {
        if (err) return next(err);

        if (!user) {
            return res.status(401).json({
                message: "User not found or invalid password"
            });
        }

        req.login(user, (err) => {
            if (err) return next(err);

            req.session.save((saveErr) => {
                if (saveErr) return next(saveErr);
                
                
                return res.status(StatusCodes.OK).json({
                    message: "Login successful",
                    user: {
                        id: user._id,
                        username: user.username
                    }
                });
            })
        });
    })(req, res, next);
}

export const logoutUser = (req,res,next)=>{
    req.logout((err)=>{
        if(err){
            return next(err)
        }

        req.session.destroy((err)=>{
            if(err){
                return next(err)
            }

            res.clearCookie("connect.sid")
            res.json({message:"Logout succesfully"})
        })
    })
}

export const updateProfile = async (req,res)=>{
    try{
        const {name,bio,headline,profilePicture, location,
                skills, education,website} = req.body

        const updateUser = await User.findByIdAndUpdate(
            req.user._id,
            {
                name,bio,headline,profilePicture, location,
                skills, education,website
            },
            {returnDocument: "after", runValidators: true }
        ).select("-hash -salt")

        res.status(StatusCodes.OK).json({
            message:"Profile updated sucessfully",
            user:updateUser
        })
    }catch (error) {
        res.status(StatusCodes.INTERNAL_SERVER_ERROR).json({
            message: "Failed to update profile"
        });
    }
}

export const getPublicUser = async(req,res)=>{
    try{
        let {id} = req.params

        if(!id || !id.trim()){
            return res.status(StatusCodes.BAD_REQUEST).json({
                message: "User ID is required"
            })
        }

        const user = await User.findById(id).select("username name headline location profilePicture")

        if(!user){
            return res.status(StatusCodes.NOT_FOUND).json({
                message : "User not Found"
            })
        }
        return res.status(StatusCodes.OK).json({user})
    }catch(error){
        console.error("Fetch public profile failed", error)

        if (error.name === "CastError") {
            return res.status(StatusCodes.BAD_REQUEST).json({
                message: "Invalid user ID"
            });
        }

        return res.status(StatusCodes.INTERNAL_SERVER_ERROR).json({
            message: "Unable to load profile"
        })
    }
}

export const searchUsers = async(req,res)=>{
    try{
        const searchTerm = req.query.q?.trim()

        if(!searchTerm){
            return res.status(StatusCodes.OK).json({
                users: []
            })
        }

        const escapedTerm = searchTerm.replace(
            /[.*+?^${}()|[\]\\]/g,
            "\\$&"
        )

        const users = await User.find({
            _id: {$ne : req.user._id},
            username:{
                $regex: escapedTerm,
                $options: "i"
            }
        }).select("username name headline location profilePicture")
          .limit(10)

        return res.status(StatusCodes.OK).json({ users });
    }catch (error) {
        console.error("Search users failed:", error);

        return res.status(StatusCodes.INTERNAL_SERVER_ERROR).json({
            message: "Unable to search users"
        });
    }
}

export const generateAIToken = (req,res)=>{
    try{
        const token = jwt.sign(
            {
                sub: String(req.user._id)
            },
            process.env.AI_TOKEN_SECRET,
            {
                expiresIn: "5m",
                issuer: "peerpath-api",
                audience: "peerpath-ai"
            }
        )

        return res.status(StatusCodes.OK).json({
            token,
            expiresIn: 300
        })
    }catch(error){
        console.error("AI token generation failed:", error);

        return res.status(StatusCodes.INTERNAL_SERVER_ERROR).json({
            message: "Unable to generate AI token"
        });
    }
}