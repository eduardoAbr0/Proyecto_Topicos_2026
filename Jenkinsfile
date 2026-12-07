pipeline {
  agent any

  parameters {
    string(name: 'IMAGE_TAG', defaultValue: 'latest', description: 'Tag ed308lejo/proyecto_teatro_pleasantville a desplegar')
    string(name: 'EC2_HOST', defaultValue: '3.148.237.199', description: 'IP EC2')
  }

  stages {
    stage('Deploy to EC2') {
      steps {
        withCredentials([sshUserPrivateKey(credentialsId: 'ec2-ssh-key', keyFileVariable: 'KEY', usernameVariable: 'SSH_USER')]) {
          bat '''
            rem ssh de Windows rechaza llaves que otros usuarios pueden leer
            for /f "delims=" %%u in ('whoami') do icacls "%KEY%" /inheritance:r /grant:r "%%u:R" >nul || exit /b 1
            ssh -i "%KEY%" -o StrictHostKeyChecking=accept-new -o BatchMode=yes %SSH_USER%@%EC2_HOST% "cd /opt/teatro && git pull --ff-only && kubectl kustomize --load-restrictor=LoadRestrictionsNone k8s/aws | kubectl apply -f - && kubectl set image deployment/teatrop-nextjs-deployment teatrop-nextjs-deployment=ed308lejo/proyecto_teatro_pleasantville:%IMAGE_TAG% && kubectl rollout restart deployment/teatrop-nextjs-deployment && kubectl rollout status deployment/mysql --timeout=180s && kubectl rollout status deployment/teatrop-nextjs-deployment --timeout=180s" || exit /b 1
          '''
        }
      }
    }

    stage('Verificar') {
      steps {
        bat 'curl -sf -o nul http://%EC2_HOST%/ || exit /b 1'
      }
    }
  }

  post {
    success {
      slackSend color: 'good', message: "Despliegue exitoso | <${env.BUILD_URL}|Ver build>"
    }
    unsuccessful {
      slackSend color: 'danger', message: "Despliegue fallido | <${env.BUILD_URL}|Ver build>"
    }
  }
}
