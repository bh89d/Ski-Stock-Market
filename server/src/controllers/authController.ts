import prisma from '../config/db';
import bcrypt from 'bcrypt';
import type {PrismaClient} from '@prisma/client';
import type {Request,Response} from 'express';
import {generateToken} from '../utils/generateToken';

// Injectable database lets HTTP integration tests use an isolated schema.
export function authHandlers(db:Pick<PrismaClient,'user'>){
 const register=async(req:Request,res:Response)=>{
  const body=req.body??{};
  const username=typeof body.username==='string'?body.username.trim():'';
  const email=typeof body.email==='string'?body.email.trim().toLowerCase():'';
  const password=typeof body.password==='string'?body.password:'';
  if(!username||!email||!password)return res.status(400).json({error:'Username, email and password are required.',code:'REQUIRED_FIELDS'});
  if(!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)||email.length>254)return res.status(400).json({error:'Enter a valid email address.',code:'INVALID_EMAIL'});
  if(Buffer.byteLength(password,'utf8')>72)return res.status(400).json({error:'Please use a shorter password (up to 72 UTF-8 bytes).',code:'PASSWORD_TOO_LONG'});
  try{
   const existingEmail=await db.user.findFirst({where:{email:{equals:email,mode:'insensitive'}},select:{userId:true}});
   if(existingEmail)return res.status(409).json({error:'An account with this email already exists. Sign in instead.',code:'EMAIL_TAKEN'});
   const existingUsername=await db.user.findUnique({where:{username},select:{userId:true}});
   if(existingUsername)return res.status(409).json({error:'This username is already taken. Choose another username.',code:'USERNAME_TAKEN'});
   const hashedPassword=await bcrypt.hash(password,10);
   const user=await db.user.create({data:{username,email,password:hashedPassword},select:{userId:true,username:true,email:true}});
   return res.status(201).json({status:'success',data:{user:{id:user.userId,username:user.username,email:user.email}}});
  }catch(error){
   // A simultaneous signup may win the unique constraint after the pre-check.
   const conflict=error as {code?:string;meta?:{target?:unknown}};
   if(conflict.code==='P2002'){
    const emailTaken=JSON.stringify(conflict.meta?.target??'').toLowerCase().includes('email');
    return res.status(409).json({error:emailTaken?'An account with this email already exists. Sign in instead.':'This username is already taken. Choose another username.',code:emailTaken?'EMAIL_TAKEN':'USERNAME_TAKEN'});
   }
   return res.status(503).json({error:'Signup is temporarily unavailable. Please try again shortly. If you already submitted, try signing in first.',code:'SIGNUP_UNAVAILABLE'});
  }
 };
 const login=async(req:Request,res:Response)=>{
  const username=typeof req.body?.username==='string'?req.body.username.trim():'';
  const password=typeof req.body?.password==='string'?req.body.password:'';
  if(!username||!password)return res.status(400).json({error:'Enter your username and password.'});
  try{
   const user=await db.user.findUnique({where:{username}});
   if(!user||!await bcrypt.compare(password,user.password))return res.status(401).json({error:'Username or password is incorrect.'});
   return res.status(200).json({status:'success',data:{userId:user.userId,username:user.username,email:user.email},token:generateToken(user.userId)});
  }catch{return res.status(503).json({error:'Sign-in is temporarily unavailable. Please try again shortly.'});}
 };
 return {register,login};
}
export const {register,login}=authHandlers(prisma);
