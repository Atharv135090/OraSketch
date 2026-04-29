import React,{useState} from "react";
import { Loader } from "lucide-react";
import { useForm } from "react-hook-form";
function Login() {
    const {
        register,
        handleSubmit,
        formState: { errors, isSubmitting }
    } = useForm();

    const[loginError,setLoginError]=useState('');

    async function submitting(e){

const formData=new FormData()
formData.append('email',e.email)
formData.append('password',e.password)

const res=await fetch ("http://localhost:8000/login",{method:"POST",body:formData})
if (!res.ok){
    let message='Couldnt parse error';
    setLoginError('Login Failed')
    try {
        const data=await res.json()
        message=JSON.stringify(data) || message
    }
    catch(error){
      console.log(error)
    }
    throw new Error(message)
}
else {
    setLoginError('Login Successful')
}

    }
    return (
        <>
            <form action="POST" onSubmit={handleSubmit(submitting)}>
                <div>Email:</div>
                <input placeholder="example@something.com" type='email' {...register('email', { required: { value: true, message: "Email is required" } })}>
                {errors.email && errors.email.message}
                </input>
                <div>Password:</div>
                <input placeholder="password" type='password' {...register('password',{required:{value:true,message:"password field cant be empty"}})}></input>
                {errors.password && errors.password.message}
                <button type='submit' disabled={isSubmitting}>Log in</button>
                {isSubmitting && <Loader />}
                {loginError && <div>{loginError}</div>}
            </form>

        </>
    )
}

export default Login;