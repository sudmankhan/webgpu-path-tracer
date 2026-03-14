import shaderCode from './shaders.wgsl?raw';

async function init() {
    // 1. Request the GPU Device
    if (!navigator.gpu) throw new Error("WebGPU not supported on this browser.");
    const adapter = await navigator.gpu.requestAdapter();
    if (!adapter) throw new Error("No appropriate GPU adapter found.");
    const device = await adapter.requestDevice();

    // 2. Setup the Canvas Context
    const canvas = document.getElementById('gpuCanvas') as HTMLCanvasElement;
    canvas.width = window.innerWidth;
    canvas.height = window.innerHeight;
    const context = canvas.getContext('webgpu') as GPUCanvasContext;
    const format = navigator.gpu.getPreferredCanvasFormat();
    context.configure({ device, format });

    // 3. Create the Storage Texture (The compute shader's canvas)
    const storageTexture = device.createTexture({
        size: [canvas.width, canvas.height],
        format: 'rgba8unorm',
        usage: GPUTextureUsage.STORAGE_BINDING | GPUTextureUsage.TEXTURE_BINDING
    });

    // 4. Compile the Shaders
    const shaderModule = device.createShaderModule({ code: shaderCode });

    // 5. Build the Compute Pipeline
    const computePipeline = device.createComputePipeline({
        layout: 'auto',
        compute: { module: shaderModule, entryPoint: 'computeMain' }
    });

    // 6. Build the Render Pipeline (to show the texture on screen)
    const renderPipeline = device.createRenderPipeline({
        layout: 'auto',
        vertex: { module: shaderModule, entryPoint: 'vertexMain' },
        fragment: { 
            module: shaderModule, 
            entryPoint: 'fragmentMain', 
            targets: [{ format }] 
        },
        primitive: { topology: 'triangle-list' }
    });

    // 7. Bind the texture to our pipelines
    const computeBindGroup = device.createBindGroup({
        layout: computePipeline.getBindGroupLayout(0),
        entries: [{ binding: 0, resource: storageTexture.createView() }]
    });

    const renderBindGroup = device.createBindGroup({
        layout: renderPipeline.getBindGroupLayout(0),
        entries: [{ binding: 0, resource: storageTexture.createView() }]
    });

    // 8. The Render Loop
    function frame() {
        const commandEncoder = device.createCommandEncoder();

        // Run Compute Pass
        const computePass = commandEncoder.beginComputePass();
        computePass.setPipeline(computePipeline);
        computePass.setBindGroup(0, computeBindGroup);
        // Dispatch enough 16x16 workgroups to cover the whole screen
        const workgroupCountX = Math.ceil(canvas.width / 16);
        const workgroupCountY = Math.ceil(canvas.height / 16);
        computePass.dispatchWorkgroups(workgroupCountX, workgroupCountY);
        computePass.end();

        // Run Render Pass
        const renderPass = commandEncoder.beginRenderPass({
            colorAttachments: [{
                view: context.getCurrentTexture().createView(),
                loadOp: 'clear', clearValue: { r: 0, g: 0, b: 0, a: 1 },
                storeOp: 'store'
            }]
        });
        renderPass.setPipeline(renderPipeline);
        renderPass.setBindGroup(0, renderBindGroup);
        renderPass.draw(3); // Draw our fullscreen triangle
        renderPass.end();

        // Submit commands to the GPU
        device.queue.submit([commandEncoder.finish()]);
        
        requestAnimationFrame(frame);
    }
    
    requestAnimationFrame(frame);
}

init().catch(console.error);