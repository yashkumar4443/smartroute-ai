pipeline {
  agent any

  tools {
    nodejs 'Node22'
  }

  stages {
    stage('Install Dependencies') {
      steps {
        dir('backend') {
          sh 'npm ci'
        }
        dir('frontend') {
          sh 'npm ci'
        }
      }
    }

    stage('Lint & Typecheck') {
      steps {
        dir('backend') {
          sh 'npm run lint'
        }
        dir('frontend') {
          sh 'npm run lint'
        }
      }
    }

    stage('Test') {
      steps {
        dir('backend') {
          sh 'npm test'
        }
      }
    }

    stage('Build') {
      steps {
        dir('backend') {
          sh 'npm run build'
        }
        dir('frontend') {
          sh 'npm run build'
        }
      }
    }
  }

  post {
    always {
      echo 'SmartRoute AI CI pipeline completed.'
    }
  }
}
