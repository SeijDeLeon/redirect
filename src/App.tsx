import { useState, useEffect } from 'react'
import './App.css'

function App() {
  const [countdown, setCountdown] = useState(3)
  const [isRedirecting, setIsRedirecting] = useState(false)
  const [redirectUrl, setRedirectUrl] = useState<string | null>(null)
  const [urlParams, setUrlParams] = useState<Record<string, string>>({})
  const [isCancelled, setIsCancelled] = useState(false)
  const [showCopied, setShowCopied] = useState(false)
  const [originalUrl, setOriginalUrl] = useState<string>('')
  const [hasProtocol, setHasProtocol] = useState<boolean>(true)
  const [redirectFailed, setRedirectFailed] = useState<boolean>(false)
  const [attemptedHttps, setAttemptedHttps] = useState<boolean>(false)

  const revisePathFromLoginToAuthCallback = (url: string): string => {
    //If the URL ends with 'login' we need to manually change it to 'browse'
    //This is to support a yet to be fixed issue with Tiled ui's redirect system
    if (url.endsWith('login')) {
      return url.replace(/login$/, 'auth-callback')
    }
    return url
  }

  useEffect(() => {
    // Parse URL parameters
    const urlSearchParams = new URLSearchParams(window.location.search)
    const params: Record<string, string> = {}
    
    for (const [key, value] of urlSearchParams.entries()) {
      params[key] = value
    }
    
    setUrlParams(params)
    
    // Check for state parameter
    const stateParam = urlSearchParams.get('state')
    
    if (stateParam) {
      setOriginalUrl(stateParam)
      const hadProtocol = stateParam.startsWith('http://') || stateParam.startsWith('https://')
      setHasProtocol(hadProtocol)
      
      try {
        // Add protocol if missing
        let urlToValidate = stateParam
        if (!hadProtocol) {
          urlToValidate = 'https://' + stateParam
        }
        //modify path if a client on the tiled ui initiated the login
        const revisedUrl = revisePathFromLoginToAuthCallback(urlToValidate)
        
        // Check if state parameter is a valid URL
        new URL(revisedUrl)
        setRedirectUrl(revisedUrl)
        setIsRedirecting(true)
      } catch {
        // Not a valid URL
        setRedirectUrl(null)
      }
    }
  }, [])

  useEffect(() => {
    if (isRedirecting && !isCancelled && countdown > 0) {
      const timer = setTimeout(() => {
        setCountdown(countdown - 1)
      }, 1000)
      
      return () => clearTimeout(timer)
    } else if (isRedirecting && !isCancelled && countdown === 0 && redirectUrl) {
      // Redirect with all parameters
      const currentParams = new URLSearchParams(window.location.search)
      const redirectUrlWithParams = new URL(redirectUrl)
      
      // Add all current URL parameters to the redirect URL
      for (const [key, value] of currentParams.entries()) {
        redirectUrlWithParams.searchParams.set(key, value)
      }
      
      // Try to redirect
      try {
        console.log('Redirecting to:', redirectUrlWithParams.toString())
        window.location.href = redirectUrlWithParams.toString()
      } catch (error) {
        // If redirect fails and we haven't tried HTTP yet, and original had no protocol
        if (!hasProtocol && !attemptedHttps && redirectUrl.startsWith('https://')) {
          setAttemptedHttps(true)
          setRedirectUrl(redirectUrl.replace('https://', 'http://'))
          setCountdown(3) // Reset countdown for HTTP attempt
        } else {
          setRedirectFailed(true)
          setIsRedirecting(false)
        }
      }
    }
  }, [countdown, isRedirecting, isCancelled, redirectUrl, hasProtocol, attemptedHttps])

  const handleCancelRedirect = () => {
    setIsCancelled(true)
    setIsRedirecting(false)
  }

  const handleContinueRedirect = () => {
    setIsCancelled(false)
    setIsRedirecting(true)
    setCountdown(3) // Reset countdown
    setRedirectFailed(false) // Reset any previous failure state
    setAttemptedHttps(false) // Reset HTTPS attempt flag
  }

  const handleCopyParams = async () => {
    try {
      const jsonParams = JSON.stringify(urlParams, null, 2)
      await navigator.clipboard.writeText(jsonParams)
      setShowCopied(true)
      setTimeout(() => setShowCopied(false), 2000) // Hide message after 2 seconds
    } catch (err) {
      console.error('Failed to copy to clipboard:', err)
    }
  }

  if (!redirectUrl) {
    return (
      <div style={{ padding: '20px', fontFamily: 'Arial, sans-serif', textAlign: 'center' }}>
        <h2>Whoops, we didn't find a url in the state parameter to redirect you!</h2>
      </div>
    )
  }

  return (
    <div style={{ padding: '20px', fontFamily: 'Arial, sans-serif', textAlign: 'center' }}>
      {redirectFailed ? (
        <div>
          <h2>Something went wrong, unable to redirect to either http://{originalUrl} or https://{originalUrl}</h2>
        </div>
      ) : isRedirecting && !isCancelled ? (
        <>
          <h2>Redirecting Soon</h2>
          <p>You will be redirected in {countdown} to {redirectUrl}</p>
          <button 
            onClick={handleCancelRedirect}
            style={{
              padding: '10px 20px',
              fontSize: '16px',
              backgroundColor: '#ff4444',
              color: 'white',
              border: 'none',
              borderRadius: '5px',
              cursor: 'pointer',
              marginBottom: '20px'
            }}
          >
            Cancel Redirect
          </button>
        </>
      ) : (
        <div>
          <h2>Redirect Cancelled</h2>
          <p>The redirect to {redirectUrl} has been cancelled.</p>
          <button 
            onClick={handleContinueRedirect}
            style={{
              padding: '10px 20px',
              fontSize: '16px',
              backgroundColor: '#28a745',
              color: 'white',
              border: 'none',
              borderRadius: '5px',
              cursor: 'pointer',
              marginTop: '10px'
            }}
          >
            Continue Redirect
          </button>
        </div>
      )}
      
      <div style={{ marginTop: '20px', textAlign: 'left', maxWidth: '600px', margin: '20px auto' }}>
        <h3>URL Parameters:</h3>
        <div style={{ 
          backgroundColor: '#f5f5f5', 
          padding: '15px', 
          borderRadius: '5px',
          fontFamily: 'monospace',
          fontSize: '14px',
          border: '1px solid #ddd',
          color: 'black'
        }}>
          {Object.keys(urlParams).length === 0 ? (
            <p>No parameters found</p>
          ) : (
            Object.entries(urlParams).map(([key, value]) => (
              <div key={key} style={{ marginBottom: '5px' }}>
                <strong>{key}:</strong> {value}
              </div>
            ))
          )}
        </div>
        <button 
          onClick={handleCopyParams}
          style={{
            marginTop: '10px',
            padding: '8px 16px',
            fontSize: '14px',
            backgroundColor: '#007acc',
            color: 'white',
            border: 'none',
            borderRadius: '5px',
            cursor: 'pointer'
          }}
        >
          Copy Parameters
        </button>
        {showCopied && (
          <div style={{ 
            marginTop: '10px', 
            color: 'green',
            fontWeight: 'bold'
          }}>
            Copied!
          </div>
        )}
      </div>
    </div>
  )
}

export default App
