import React from 'react'
import { Layout } from '@/components/shared'
import { Header as LoginHeader } from '@/components/Login/layout'
import { Form as LoginForm } from '@/components/Login/forms'

const Login = () => {
  return (
    <Layout className='min-w-screen'>
      <LoginHeader />
      <LoginForm />
    </Layout>
  )
}

export default Login
